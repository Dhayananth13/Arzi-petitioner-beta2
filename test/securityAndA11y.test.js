import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function startServer(port, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(ROOT_DIR, 'server.js')], {
      cwd: ROOT_DIR,
      env: {
        PATH: process.env.PATH || '',
        NODE_ENV: 'production',
        PORT: String(port),
        ...extraEnv,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill('SIGTERM');
        reject(
          new Error(
            `Timed out waiting for server on port ${port}. stdout=${stdout} stderr=${stderr}`
          )
        );
      }
    }, 10000);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
      if (!settled && stdout.toLowerCase().includes('running')) {
        settled = true;
        clearTimeout(timer);
        resolve(child);
      }
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('exit', (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(
          new Error(
            `Server on port ${port} exited early (${code}). stdout=${stdout} stderr=${stderr}`
          )
        );
      }
    });
  });
}

function stopServer(child) {
  return new Promise((resolve) => {
    if (!child || child.killed) {
      resolve();
      return;
    }
    child.once('exit', () => resolve());
    child.kill('SIGTERM');
    setTimeout(() => {
      try {
        child.kill('SIGKILL');
      } catch {
        // Ignore
      }
      resolve();
    }, 2000);
  });
}

function walkSourceFiles(dir, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkSourceFiles(fullPath, results);
    } else if (/\.(ts|tsx|js|mjs)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

test('Security headers and API input validation (port 3911)', async (t) => {
  const server = await startServer(3911, {
    GEMINI_API_KEY: 'test-validation-key-non-placeholder',
  });
  t.after(() => stopServer(server));

  await t.test('Sets hardened HTTP headers and hides X-Powered-By without blocking iframes', async () => {
    const res = await fetch('http://127.0.0.1:3911/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.equal(res.headers.get('x-frame-options'), null);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(
      res.headers.get('referrer-policy'),
      'strict-origin-when-cross-origin'
    );
    const permissions = res.headers.get('permissions-policy') || '';
    assert.ok(permissions.includes('microphone=(self)'));
    assert.ok(permissions.includes('camera=()'));
  });

  await t.test('POST /api/gemini rejects unsupported modes with 400', async () => {
    const res = await fetch('http://127.0.0.1:3911/api/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'arbitrary_mode' }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.match(body.error, /unsupported/i);
  });

  await t.test('POST /api/gemini transcribe rejects non-base64 audio payload with 400', async () => {
    const res = await fetch('http://127.0.0.1:3911/api/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'transcribe',
        audio: '<script>alert(1)</script>',
      }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.match(body.error, /invalid base64/i);
  });

  await t.test('POST /api/tts rejects empty text with 400', async () => {
    const res = await fetch('http://127.0.0.1:3911/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: '   ' }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error, 'text is required');
  });

  await t.test('POST /api/pdf sanitizes untrusted language values in Content-Disposition', async () => {
    const res = await fetch('http://127.0.0.1:3911/api/pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        letter: 'To,\nThe Tahsildar,\nTest Petition.',
        language: '../../../etc/passwd',
      }),
    });
    assert.equal(res.status, 200);
    assert.equal(
      res.headers.get('content-disposition'),
      'attachment; filename="arzi-petition-en.pdf"'
    );
    assert.equal(res.headers.get('cache-control'), 'no-store');
  });
});

test('API sliding-window rate limiter enforces 429 with Retry-After (port 3912)', async (t) => {
  const server = await startServer(3912, {
    API_RATE_LIMIT_MAX: '2',
  });
  t.after(() => stopServer(server));

  const payload = JSON.stringify({
    letter: 'To,\nThe Block Development Officer,\nSample petition.',
    language: 'en',
  });

  const r1 = await fetch('http://127.0.0.1:3912/api/pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
  });
  assert.equal(r1.status, 200);
  assert.equal(r1.headers.get('ratelimit-limit'), '2');
  assert.equal(r1.headers.get('ratelimit-remaining'), '1');

  const r2 = await fetch('http://127.0.0.1:3912/api/pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
  });
  assert.equal(r2.status, 200);
  assert.equal(r2.headers.get('ratelimit-remaining'), '0');

  const r3 = await fetch('http://127.0.0.1:3912/api/pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
  });
  assert.equal(r3.status, 429);
  assert.ok(Number(r3.headers.get('retry-after')) >= 1);
  const body = await r3.json();
  assert.match(body.error, /too many requests/i);
});

test('Static code quality, security hygiene, and WCAG accessibility invariants', () => {
  const sourceFiles = [
    path.join(ROOT_DIR, 'server.js'),
    ...walkSourceFiles(path.join(ROOT_DIR, 'src')),
  ];

  const forbiddenPatterns = [
    { name: 'dangerouslySetInnerHTML', regex: /dangerouslySetInnerHTML/ },
    { name: 'innerHTML assignment', regex: /\.innerHTML\s*=/ },
    { name: 'eval call', regex: /\beval\s*\(/ },
    { name: 'new Function', regex: /\bnew\s+Function\s*\(/ },
  ];

  for (const file of sourceFiles) {
    const content = fs.readFileSync(file, 'utf8');
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        pattern.regex.test(content),
        false,
        `${path.relative(ROOT_DIR, file)} must not contain ${pattern.name}`
      );
    }
  }

  // Strict TypeScript enabled
  const tsconfig = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'tsconfig.json'), 'utf8')
  );
  assert.equal(tsconfig.compilerOptions.strict, true);
  assert.equal(tsconfig.compilerOptions.noUnusedLocals, true);
  assert.equal(tsconfig.compilerOptions.noUnusedParameters, true);

  // ErrorBoundary wired at root
  const mainTsx = fs.readFileSync(path.join(ROOT_DIR, 'src/main.tsx'), 'utf8');
  assert.ok(mainTsx.includes('<ErrorBoundary>'));

  // Skip-to-main-content link, main landmark, and dynamic html lang sync
  const appTsx = fs.readFileSync(path.join(ROOT_DIR, 'src/App.tsx'), 'utf8');
  assert.ok(appTsx.includes('href="#main-content"'));
  assert.ok(appTsx.includes('id="main-content"'));
  assert.ok(appTsx.includes('document.documentElement.lang'));

  // Keyboard focus-visible and prefers-reduced-motion CSS rules
  const indexCss = fs.readFileSync(path.join(ROOT_DIR, 'src/index.css'), 'utf8');
  assert.ok(indexCss.includes(':focus-visible'));
  assert.ok(indexCss.includes('prefers-reduced-motion: reduce'));

  // All 3 modal dialogs use useAccessibleDialog focus trap + ARIA dialog attributes
  for (const modalFile of [
    'src/components/SettingsModal.tsx',
    'src/components/ApplicationsDrawer.tsx',
    'src/components/PetitionTypesModal.tsx',
  ]) {
    const content = fs.readFileSync(path.join(ROOT_DIR, modalFile), 'utf8');
    assert.ok(
      content.includes('useAccessibleDialog('),
      `${modalFile} must use useAccessibleDialog`
    );
    assert.ok(
      content.includes('role="dialog"') && content.includes('aria-modal="true"'),
      `${modalFile} must declare role="dialog" and aria-modal="true"`
    );
    assert.ok(
      content.includes('aria-labelledby='),
      `${modalFile} must declare aria-labelledby`
    );
  }

  // Production Dockerfile runs non-root with HEALTHCHECK and copies server utilities
  const dockerfile = fs.readFileSync(path.join(ROOT_DIR, 'Dockerfile'), 'utf8');
  assert.ok(dockerfile.includes('USER node'));
  assert.ok(dockerfile.includes('HEALTHCHECK'));
  assert.ok(dockerfile.includes('letterGrounding.js'));
  assert.ok(dockerfile.includes('pdfGenerator.js'));
});
