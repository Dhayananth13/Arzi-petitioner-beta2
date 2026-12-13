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

const speechPrep = await loadTsModule('src/utils/speechPrep.ts');
const speech = await loadTsModule('src/utils/speech.ts');
const types = await loadTsModule('src/types.ts');

test('1. Speech prep: expands Reg., TSO, No. and civic abbreviations cleanly', () => {
  const input =
    'Sub. Reg. ration card No. TN-33-0045812 submitted to the TSO and VAO at the CSC near FPS.';
  const expanded = speechPrep.expandAbbreviationsForSpeech(input);
  assert.match(expanded, /\bSubject\b/i);
  assert.match(expanded, /\bregarding\b/i);
  assert.match(expanded, /\bnumber\b/i);
  assert.match(expanded, /Taluk Supply Officer/);
  assert.match(expanded, /Village Administrative Officer/);
  assert.match(expanded, /Common Service Centre/);
  assert.match(expanded, /Fair Price Shop/);
});

test('2. Speech prep: reads ID numbers slowly character-by-character in small groups without mangling dates/years', () => {
  assert.equal(
    speechPrep.formatIdTokenForSpeech('TN-33-0045812'),
    'T N, 33, 0 0 4 5, 8 1 2'
  );
  const sample =
    'Ration Card TN-33-0045812, PIN 625001, dated 13/12/2026 in year 2026.';
  const spoken = speechPrep.slowFormatIdsForSpeech(sample);
  assert.ok(spoken.includes('T N, 33, 0 0 4 5, 8 1 2'), `Got: ${spoken}`);
  assert.ok(spoken.includes('6 2 5, 0 0 1'), `Got: ${spoken}`);
  assert.ok(spoken.includes('13/12/2026'), `Dates should be preserved: ${spoken}`);
  assert.ok(spoken.includes('year 2026'), `4-digit year should be preserved: ${spoken}`);
});

test('3. Speech prep: converts numbered points (1., 2., 3.) to localized ordinals across languages', () => {
  const en = speechPrep.convertNumberedPointsToOrdinals(
    '1. Name was removed.\n2. Rice stopped for 3 months.',
    'en'
  );
  assert.ok(en.includes('First, Name was removed.'));
  assert.ok(en.includes('Second, Rice stopped for 3 months.'));

  const hi = speechPrep.convertNumberedPointsToOrdinals(
    '1. नाम हटा दिया गया।\n2. तीन महीने से चावल नहीं मिला।',
    'hi'
  );
  assert.ok(hi.includes('पहला, नाम हटा दिया गया।'));
  assert.ok(hi.includes('दूसरा, तीन महीने से चावल नहीं मिला।'));

  const ta = speechPrep.convertNumberedPointsToOrdinals(
    '1. பெயர் நீக்கப்பட்டது.\n2. அரிசி கிடைக்கவில்லை.',
    'ta'
  );
  assert.ok(ta.includes('முதலாவதாக, பெயர் நீக்கப்பட்டது.'));
  assert.ok(ta.includes('இரண்டாவதாக, அரிசி கிடைக்கவில்லை.'));

  const kn = speechPrep.convertNumberedPointsToOrdinals(
    '1. ಹೆಸರು ತೆಗೆದುಹಾಕಲಾಗಿದೆ.\n2. ಅಕ್ಕಿ ಸಿಕ್ಕಿಲ್ಲ.',
    'kn'
  );
  assert.ok(kn.includes('ಮೊದಲನೆಯದಾಗಿ, ಹೆಸರು ತೆಗೆದುಹಾಕಲಾಗಿದೆ.'));
  assert.ok(kn.includes('ಎರಡನೆಯದಾಗಿ, ಅಕ್ಕಿ ಸಿಕ್ಕಿಲ್ಲ.'));
});

test('4. prepareLetterForSpeech: chunks by paragraph <= 400 chars, skips signature & repeated address, says blank once, never mutates letter', () => {
  const originalLetter = [
    'To,\nThe TSO,\nTaluk Office, Melur,\nMadurai District, Tamil Nadu - 625106',
    'Subject: Reg. Ration Card No. TN-33-0045812',
    '1. My wife name was removed from Ration Card No. TN-33-0045812 and we have not received rice for 3 months. ' +
      'Please verify the family register immediately and restore the missing member entry in our smart card record so that monthly rice supply can resume without further delay at our local FPS counter. ' +
      'I am attaching [Attach ration card copy] and [Mention earlier complaint, if any] for your kind reference and verification.',
    '2. I request you to restore the name and resume rice supply.',
    'Yours faithfully,\nMurugan\nMelur Village, Madurai District, Tamil Nadu - 625106\nSignature / Thumb impression\n[Signature / Thumb impression]',
  ].join('\n\n');

  const snapshot = String(originalLetter);
  const prepared = speechPrep.prepareLetterForSpeech(originalLetter, 'en', 400);

  // Original letter text is completely untouched
  assert.equal(originalLetter, snapshot);
  assert.equal(prepared.paragraphs.length, 5);
  assert.ok(prepared.chunks.length >= 5, 'Long paragraph should split into <= 400 char chunks');

  for (const chunk of prepared.chunks) {
    assert.ok(
      chunk.text.length <= 400,
      `Chunk ${chunk.index} exceeded 400 chars (${chunk.text.length}): ${chunk.text}`
    );
    assert.ok(
      chunk.paragraphIndex >= 0 && chunk.paragraphIndex < prepared.paragraphs.length,
      'Every chunk must map to a valid paragraph index'
    );
  }

  const allSpoken = prepared.chunks.map((c) => c.text).join(' ');
  assert.ok(allSpoken.includes('Taluk Supply Officer'));
  assert.ok(allSpoken.includes('regarding'));
  assert.ok(allSpoken.includes('T N, 33, 0 0 4 5, 8 1 2'));
  assert.ok(allSpoken.includes('First,'));
  assert.ok(allSpoken.includes('Second,'));
  assert.ok(!/signature\s*\/\s*thumb\s*impression/i.test(allSpoken));

  // "blank, to be filled" spoken at most ONCE even with multiple bracketed placeholders
  const blankOccurrences = allSpoken.match(/blank, to be filled/gi) || [];
  assert.equal(blankOccurrences.length, 1);

  // Repeated address line in closing block should not be spoken twice
  const addressMentions = allSpoken.match(/Madurai District, Tamil Nadu/gi) || [];
  assert.equal(addressMentions.length, 1);
});

test('5. Fallback browser voice picker: prefers Google/Natural/Neural voices and returns null when language is absent', () => {
  const voices = [
    { name: 'eSpeak Tamil', lang: 'ta-IN' },
    { name: 'Google தமிழ்', lang: 'ta-IN' },
    { name: 'Microsoft Pallavi Natural', lang: 'ta-IN' },
    { name: 'English US Default', lang: 'en-US' },
    { name: 'Google UK English Female', lang: 'en-GB' },
  ];

  const pickedTa = speech.pickBestBrowserVoice(voices, 'ta-IN');
  assert.ok(pickedTa);
  assert.match(pickedTa.name, /Natural|Google/i);

  const pickedEn = speech.pickBestBrowserVoice(voices, 'en-IN');
  assert.ok(pickedEn);
  assert.match(pickedEn.name, /Google/i);

  // Missing language returns null (so UI shows AUDIO_UNAVAILABLE_NOTICE + plain summary)
  const pickedOr = speech.pickBestBrowserVoice(voices, 'or-IN');
  assert.equal(pickedOr, null);
  assert.equal(
    speechPrep.AUDIO_UNAVAILABLE_NOTICE,
    'Audio not available for this language on this device. Showing the plain summary instead.'
  );
});

test('6. Reader UI labels cover all 13 languages cleanly with no Devanagari leakage', () => {
  const devanagariRegex = /[\u0900-\u097F]/;
  for (const lang of types.LANGUAGE_OPTIONS) {
    const labels = speechPrep.getReaderUiLabels(lang.code);
    assert.ok(labels.readSummary.length > 0, `Missing readSummary for ${lang.code}`);
    assert.ok(labels.readFullLetter.length > 0, `Missing readFullLetter for ${lang.code}`);
    assert.ok(labels.readingParagraph(1, 4).includes('1'));
    assert.ok(labels.readingParagraph(1, 4).includes('4'));
    if (lang.code !== 'hi' && lang.code !== 'mr') {
      assert.equal(
        devanagariRegex.test(labels.readSummary),
        false,
        `Devanagari leaked into ${lang.code} readSummary`
      );
      assert.equal(
        devanagariRegex.test(labels.readFullLetter),
        false,
        `Devanagari leaked into ${lang.code} readFullLetter`
      );
    }
  }
});

test('7. Server /api/tts uses one consistent Gemini TTS voice (Kore) and helpful-clerk style across all languages', () => {
  const serverSource = fs.readFileSync(path.join(ROOT_DIR, 'server.js'), 'utf8');
  assert.ok(serverSource.includes("const ARZI_CONSISTENT_TTS_VOICE = 'Kore'"));
  assert.ok(serverSource.includes('gemini-3.8-flash-lite-tts'));
  assert.ok(serverSource.includes("apiVersion: 'v1beta'"));
  assert.match(serverSource, /helpful clerk reading/i);
  assert.match(serverSource, /slightly slow, warm, respectful/i);
  assert.ok(!serverSource.includes("voiceName: 'Zephyr'"));
});

test('8. LetterCard and App wire Read summary next to Read full letter, mini player, paragraph highlight, and chunked Gemini TTS', () => {
  const letterCardSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src/components/LetterCard.tsx'),
    'utf8'
  );
  const appSource = fs.readFileSync(
    path.join(ROOT_DIR, 'src/App.tsx'),
    'utf8'
  );

  // Mini player + paragraph highlight + Read summary next to Read full letter + audio-unavailable banner
  assert.ok(letterCardSource.includes('data-testid="letter-audio-player"'));
  assert.ok(letterCardSource.includes('data-testid="reader-play-pause-btn"'));
  assert.ok(letterCardSource.includes('data-testid="reader-stop-btn"'));
  assert.ok(letterCardSource.includes('data-testid={`letter-paragraph-${para.index}`}'));
  assert.ok(letterCardSource.includes('data-active-paragraph={isHighlighted ? \'true\' : undefined}'));
  assert.ok(letterCardSource.includes('data-testid="read-summary-btn"'));
  assert.ok(letterCardSource.includes('data-testid="read-letter-btn"'));
  assert.ok(letterCardSource.includes('data-testid="audio-unavailable-notice"'));
  assert.ok(letterCardSource.includes('data-testid="plain-summary-box"'));

  // App uses startChunkedGeminiReader for full letter, summary, and submission guide
  assert.ok(appSource.includes('prepareLetterForSpeech('));
  assert.ok(appSource.includes('startChunkedGeminiReader({'));
  assert.ok(appSource.includes("mode: 'letter'"));
  assert.ok(appSource.includes("mode: 'summary'"));
  assert.ok(appSource.includes("mode: 'guide'"));
  assert.ok(appSource.includes('AUDIO_UNAVAILABLE_NOTICE'));
});
