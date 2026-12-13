import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

async function loadTsModule(relPath) {
  const result = esbuild.buildSync({
    entryPoints: [path.join(ROOT_DIR, relPath)],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
  });
  const code = result.outputFiles[0].text;
  const b64 = Buffer.from(code, 'utf8').toString('base64');
  return import(`data:text/javascript;base64,${b64}`);
}

const letterLang = await loadTsModule('src/utils/letterLanguage.ts');
const uiStrings = await loadTsModule('src/utils/uiStrings.ts');

function readFile(relPath) {
  return fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
}

test('1. Mobile (<768px): compact Header menu, shorter hero media (<=40vh), mic+greeting first, single mobile language chip', () => {
  const headerSrc = readFile('src/components/Header.tsx');
  const showcaseSrc = readFile('src/components/ShowcaseSections.tsx');
  const convSrc = readFile('src/components/ConversationPanel.tsx');

  // Header: mobile Menu button & dropdown with Demo, My applications, Start new petition, Settings
  assert.match(headerSrc, /data-testid="mobile-menu-btn"/);
  assert.match(headerSrc, /data-testid="mobile-header-menu"/);
  assert.match(headerSrc, /data-testid="mobile-demo-btn"/);
  assert.match(headerSrc, /data-testid="mobile-my-applications-btn"/);
  assert.match(headerSrc, /data-testid="mobile-new-petition-btn"/);
  assert.match(headerSrc, /data-testid="mobile-settings-btn"/);

  // Hero media capped to max 40% screen height on mobile
  assert.match(showcaseSrc, /data-testid="hero-media-box"/);
  assert.match(showcaseSrc, /max-h-\[40svh\]/);

  // ConversationPanel mobile order: (a) language chip top -> (b) messages -> (c) mic+options+status -> (d) Wispr box bottom
  assert.match(convSrc, /data-testid="language-bar-block"[\s\S]*?order-1/);
  assert.match(convSrc, /data-testid="conversation-thread-block"[\s\S]*?order-2/);
  assert.match(convSrc, /data-testid="mic-workspace-block"[\s\S]*?order-3/);
  assert.match(convSrc, /data-testid="mobile-language-chip"/);
  assert.match(convSrc, /Language:\{' '\}/);
  assert.match(
    convSrc,
    /latestMessageRef\.current\?\.scrollIntoView\(\{\s*behavior:\s*'smooth',\s*block:\s*'nearest',\s*\}\)/
  );
});

test('2. Hero "Start speaking" scrolls to mic and starts listening immediately without a second tap', () => {
  const appSrc = readFile('src/App.tsx');

  assert.match(
    appSrc,
    /const handleHeroStartSpeaking = useCallback\(\(\) => \{[\s\S]*?scrollToConversation\(\);[\s\S]*?startMicListeningRef\.current\(\)/
  );
  assert.match(appSrc, /<HeroShowcase[\s\S]*?onStartSpeaking=\{handleHeroStartSpeaking\}/);
});

test('3. Advanced options (Hands-free, Noisy room, Saral mode) live inside a single Options button + sheet next to the mic', () => {
  const convSrc = readFile('src/components/ConversationPanel.tsx');

  assert.match(convSrc, /data-testid="voice-options-btn"/);
  assert.match(convSrc, /data-testid="voice-options-sheet"/);

  // All three toggles are rendered inside the options sheet container
  const sheetIdx = convSrc.indexOf('data-testid="voice-options-sheet"');
  assert.ok(sheetIdx !== -1, 'voice-options-sheet must exist');
  const afterSheet = convSrc.slice(sheetIdx);
  assert.ok(afterSheet.includes('data-testid="hands-free-toggle"'));
  assert.ok(afterSheet.includes('data-testid="noisy-room-toggle"'));
  assert.ok(afterSheet.includes('data-testid="saral-mode-toggle"'));
});

test('4. Citizen view: Speech engine moved out of Header into Settings, "Words Arzi knows", and Under the hood gated by Helper / Demo view', () => {
  const headerSrc = readFile('src/components/Header.tsx');
  const settingsSrc = readFile('src/components/SettingsModal.tsx');
  const caseSrc = readFile('src/components/CaseCard.tsx');
  const appSrc = readFile('src/App.tsx');

  // Header no longer displays activeEngineLabel / Speech: Gemini
  assert.equal(headerSrc.includes('activeEngineLabel'), false);
  assert.equal(headerSrc.includes('speech-engine-pill'), false);

  // SettingsModal displays Speech engine and Helper / Demo view toggle
  assert.match(settingsSrc, /data-testid="speech-engine-pill"/);
  assert.match(settingsSrc, /data-testid="helper-demo-view-toggle"/);
  assert.match(settingsSrc, /Helper \/ Demo view/);

  // Renamed label in uiStrings
  assert.equal(uiStrings.getUiStrings('en').namesSpellRight, 'Words Arzi knows:');

  // Under the hood hidden by default unless helperDemoView is enabled
  assert.match(caseSrc, /helperDemoView = false/);
  assert.match(caseSrc, /\{helperDemoView && !saralMode && \(/);
  assert.match(appSrc, /helperDemoView: false/);
  assert.match(appSrc, /helperDemoView=\{Boolean\(settings\.helperDemoView\)\}/);
});

test('5. Empty state in LetterCard hides toolbar/toggle/voice-edit/actions until a draft exists, then reveals with gentle fade', () => {
  const letterSrc = readFile('src/components/LetterCard.tsx');
  const cssSrc = readFile('src/index.css');

  assert.match(cssSrc, /\.arzi-fade-in/);
  assert.match(letterSrc, /data-testid="letter-empty-state"/);

  // Controls gated behind hasLetter and animated with arzi-fade-in
  assert.match(
    letterSrc,
    /\{hasLetter && \(\s*<div\s+data-testid="letter-language-toggle"\s+className="arzi-fade-in/
  );
  assert.match(
    letterSrc,
    /\{hasLetter && \(\s*<div className="arzi-fade-in no-print mb-4 rounded-xl/
  );
  assert.match(
    letterSrc,
    /\{hasLetter && \(\s*<div\s+data-testid="letter-action-buttons"\s+className="arzi-fade-in/
  );
});

test('6. Mobile live progress sticky bar shows "Case file · X/Y ✓ · Ready soon" while talking and switches to "Letter ready · Listen"', () => {
  const appSrc = readFile('src/App.tsx');

  assert.match(appSrc, /data-testid="mobile-live-progress-bar"/);
  assert.match(appSrc, /Case file · \{mobileFilledCount\}\/\{mobileTotalCount\} ✓ · Ready soon/);
  assert.match(appSrc, /Letter ready · Listen/);
  assert.match(appSrc, /onClick=\{scrollToCaseFile\}/);
  assert.match(appSrc, /handleReadSummaryAloud\(\)/);
});

test('7. Letter language default follows selected/detected language and never defaults to Hindi when English is selected', () => {
  assert.equal(
    letterLang.resolveDefaultLetterLanguage({
      spokenLanguage: 'en',
      fields: [],
      userTexts: [],
    }),
    'en'
  );
  assert.equal(
    letterLang.resolveStateToggleLanguage({
      spokenLanguage: 'en',
      fields: [],
      userTexts: [],
    }),
    'en'
  );

  // Still resolves Tamil for Madurai and Hindi for Bihar/Gopalganj
  assert.equal(
    letterLang.resolveStateToggleLanguage({
      spokenLanguage: 'en',
      fields: [{ label: 'Location', value: 'Melur, Madurai' }],
      userTexts: [],
    }),
    'ta'
  );
  assert.equal(
    letterLang.resolveDefaultLetterLanguage({
      spokenLanguage: 'hi',
      fields: [],
      userTexts: [],
    }),
    'hi'
  );

  // LetterCard omits the second state button when stateOfficialLanguage is 'en'
  const letterSrc = readFile('src/components/LetterCard.tsx');
  assert.match(letterSrc, /const showStateLangButton = stateOfficialLanguage !== 'en';/);
  assert.match(letterSrc, /\{showStateLangButton && \(/);
});
