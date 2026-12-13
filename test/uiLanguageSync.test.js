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

const uiStrings = await loadTsModule('src/utils/uiStrings.ts');
const voiceGuard = await loadTsModule('src/utils/voiceGuard.ts');
const types = await loadTsModule('src/types.ts');

test('1. On page load: detectBrowserPreferredLanguage reads navigator.languages and falls back to English + rotating hero', () => {
  const ta = uiStrings.detectBrowserPreferredLanguage(['ta-IN', 'en-US']);
  assert.equal(ta.language, 'ta');
  assert.equal(ta.matchedBrowserLanguage, true);
  assert.equal(ta.shouldRotateHero, false);

  const kn = uiStrings.detectBrowserPreferredLanguage(['kn-IN']);
  assert.equal(kn.language, 'kn');
  assert.equal(kn.matchedBrowserLanguage, true);
  assert.equal(kn.shouldRotateHero, false);

  const hi = uiStrings.detectBrowserPreferredLanguage(['hi-IN', 'en-IN']);
  assert.equal(hi.language, 'hi');
  assert.equal(hi.matchedBrowserLanguage, true);
  assert.equal(hi.shouldRotateHero, false);

  const unsupported = uiStrings.detectBrowserPreferredLanguage(['fr-FR', 'de-DE']);
  assert.equal(unsupported.language, 'en');
  assert.equal(unsupported.matchedBrowserLanguage, false);
  assert.equal(unsupported.shouldRotateHero, true);

  const empty = uiStrings.detectBrowserPreferredLanguage([]);
  assert.equal(empty.language, 'en');
  assert.equal(empty.matchedBrowserLanguage, false);
  assert.equal(empty.shouldRotateHero, true);

  assert.ok(uiStrings.ROTATING_HERO_HEADINGS.length >= 13);
});

test('2. Whole-page UI strings cover all 13 languages with zero stray Devanagari Hindi in non-Hindi/Marathi languages', () => {
  // Exclude U+0964/U+0965 (shared Indic danda punctuation used in Bengali, Assamese, Odia, Punjabi)
  const devanagariLetterRegex = /[\u0900-\u0963\u0966-\u097F]/;

  for (const opt of types.LANGUAGE_OPTIONS) {
    const s = uiStrings.getUiStrings(opt.code);
    assert.ok(s.tagline.length > 0, `${opt.code} missing tagline`);
    assert.ok(s.heroHeading.length > 0, `${opt.code} missing heroHeading`);
    assert.ok(s.heroTagline.length > 0, `${opt.code} missing heroTagline`);
    assert.ok(s.speakIn.length > 0, `${opt.code} missing speakIn`);
    assert.ok(s.emptyGreeting.length > 0, `${opt.code} missing emptyGreeting`);
    assert.ok(s.caseFileTitle.length > 0, `${opt.code} missing caseFileTitle`);
    assert.ok(s.formalApplicationTitle.length > 0, `${opt.code} missing formalApplicationTitle`);
    assert.ok(s.whereToSubmitTitle.length > 0, `${opt.code} missing whereToSubmitTitle`);
    assert.ok(s.downloadPdf.length > 0, `${opt.code} missing downloadPdf`);
    assert.ok(s.readItToMe.length > 0, `${opt.code} missing readItToMe`);

    // Ensure non-Devanagari languages never leak hardcoded Hindi labels ("अर्ज़ी", "भाषा चुनें", etc.)
    if (opt.code !== 'hi' && opt.code !== 'mr') {
      const combined = [
        s.tagline,
        s.heroHeading,
        s.heroTagline,
        s.speakIn,
        s.saralMode,
        s.moreLanguages,
        s.citizenLabel,
        s.arziLabel,
        s.caseFileTitle,
        s.stillNeeded,
        s.formalApplicationTitle,
        s.whereToSubmitTitle,
      ].join(' | ');
      assert.equal(
        devanagariLetterRegex.test(combined),
        false,
        `${opt.code} should not contain stray Devanagari Hindi labels: ${combined}`
      );
    }

    // Localized switch toast includes native language name
    const toast = uiStrings.buildSwitchedLanguageToast(opt.code);
    assert.ok(
      toast.includes(opt.nativeName),
      `toast for ${opt.code} should include ${opt.nativeName}, got: ${toast}`
    );
  }
});

test('3. First real message (6+ words, including romanised Tanglish / Kanglish) locks whole-page language immediately', () => {
  const unlockedEn = {
    currentLang: 'en',
    locked: false,
    otherLangStreakLang: null,
    otherLangStreakCount: 0,
  };

  // Romanised Tamil ("En peyar Murugan ...") -> detects Tamil and locks
  const taRes = voiceGuard.evaluateLanguageLockTurn(
    unlockedEn,
    'En peyar Murugan, en manaivi peyar ration card-la neekittanga three months rice varala'
  );
  assert.equal(taRes.action, 'lock_initial');
  assert.equal(taRes.targetLang, 'ta');
  assert.equal(taRes.nextState.locked, true);

  // Romanised Kannada ("Nanna hesaru Ravi ...") -> detects Kannada and locks
  const knRes = voiceGuard.evaluateLanguageLockTurn(
    unlockedEn,
    'Nanna hesaru Ravi, nanna pension baruttilla six months aayitu Tumakuru district'
  );
  assert.equal(knRes.action, 'lock_initial');
  assert.equal(knRes.targetLang, 'kn');
  assert.equal(knRes.nextState.locked, true);
});

test('4. App.tsx shares a single currentLanguage across all panels and keeps it on Start new petition while unlocking detection', () => {
  const appSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/App.tsx'), 'utf8');
  const convSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/ConversationPanel.tsx'),
    'utf8'
  );
  const headerSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/Header.tsx'),
    'utf8'
  );
  const caseSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/CaseCard.tsx'),
    'utf8'
  );
  const letterSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/LetterCard.tsx'),
    'utf8'
  );
  const whereSrc = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/WhereToSubmitCard.tsx'),
    'utf8'
  );

  // Single currentLanguage initialized from detectBrowserPreferredLanguage
  assert.match(appSrc, /detectBrowserPreferredLanguage\(\)/);
  assert.match(appSrc, /const \[currentLanguage, setCurrentLanguageState\]/);

  // Passed to every major section
  assert.match(appSrc, /<Header[\s\S]*?language=\{currentLanguage\}/);
  assert.match(appSrc, /<HeroShowcase[\s\S]*?language=\{currentLanguage\}/);
  assert.match(appSrc, /<CaseCard[\s\S]*?language=\{currentLanguage\}/);
  assert.match(appSrc, /<LetterCard[\s\S]*?selectedLanguage=\{currentLanguage\}/);
  assert.match(appSrc, /<WhereToSubmitCard[\s\S]*?selectedLanguage=\{currentLanguage\}/);

  // Clickable language-switch toast opens language selector
  assert.match(convSrc, /<button[\s\S]*?data-testid="language-switch-toast"[\s\S]*?setMoreLanguagesOpen\(true\)/);

  // Zero hardcoded Hindi/English bilingual headings left in UI components
  assert.equal(headerSrc.includes('बोलिए, अर्ज़ी हम लिखेंगे'), false);
  assert.equal(convSrc.includes('Speak in / भाषा चुनें'), false);
  assert.equal(convSrc.includes('Citizen / आप'), false);
  assert.equal(caseSrc.includes('Case File · अर्ज़ी विवरण'), false);
  assert.equal(letterSrc.includes('Formal Application · औपचारिक अर्ज़ी'), false);
  assert.equal(whereSrc.includes('Where to submit / कहाँ जमा करें'), false);
});
