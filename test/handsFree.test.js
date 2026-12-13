import test from 'node:test';
import assert from 'node:assert/strict';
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

const voiceCommands = await loadTsModule('src/utils/voiceCommands.ts');
const speech = await loadTsModule('src/utils/speech.ts');

test('1. Wake word matcher recognizes Arzi, अर्ज़ी, Bolo, बोलो and ignores other speech', () => {
  assert.equal(voiceCommands.containsWakeWord('Arzi'), true);
  assert.equal(voiceCommands.containsWakeWord('hey arzi please listen'), true);
  assert.equal(voiceCommands.containsWakeWord('अर्ज़ी'), true);
  assert.equal(voiceCommands.containsWakeWord('अर्जी'), true);
  assert.equal(voiceCommands.containsWakeWord('Bolo'), true);
  assert.equal(voiceCommands.containsWakeWord('बोलो'), true);

  assert.equal(voiceCommands.containsWakeWord('My pension stopped'), false);
  assert.equal(voiceCommands.containsWakeWord('download'), false);
  assert.equal(voiceCommands.containsWakeWord(''), false);
});

test('2. Parses ready-letter voice commands in English and Hindi', () => {
  assert.deepEqual(voiceCommands.parseReadyLetterCommand('read it'), { type: 'read' });
  assert.deepEqual(voiceCommands.parseReadyLetterCommand('पढ़ो'), { type: 'read' });

  assert.deepEqual(voiceCommands.parseReadyLetterCommand('download'), { type: 'download' });
  assert.deepEqual(voiceCommands.parseReadyLetterCommand('डाउनलोड'), { type: 'download' });

  assert.deepEqual(voiceCommands.parseReadyLetterCommand('WhatsApp'), { type: 'whatsapp' });
  assert.deepEqual(voiceCommands.parseReadyLetterCommand('भेजो'), { type: 'whatsapp' });

  assert.deepEqual(voiceCommands.parseReadyLetterCommand('start again'), { type: 'start_again' });
  assert.deepEqual(voiceCommands.parseReadyLetterCommand('नई अर्ज़ी'), { type: 'start_again' });

  assert.deepEqual(voiceCommands.parseReadyLetterCommand('change district'), {
    type: 'change_field',
    fieldQuery: 'district',
  });
  assert.deepEqual(voiceCommands.parseReadyLetterCommand('नाम बदलो'), {
    type: 'change_field',
    fieldQuery: 'नाम',
  });
  assert.equal(voiceCommands.parseReadyLetterCommand('My pension stopped in July'), null);
});

test('3. Finds exact text selection in letter for "change [field]" commands', () => {
  const fields = [
    { label: 'Name', value: 'Murugan' },
    { label: 'Village', value: 'Kovilpatti' },
    { label: 'Taluk', value: 'Sattur' },
    { label: 'District', value: 'Virudhunagar' },
    { label: 'State', value: 'Tamil Nadu' },
    { label: 'Ration Card / Application Ref', value: 'TN-456789' },
  ];
  const letter = `To,
The District Food & Civil Supplies Officer, Virudhunagar

I, Murugan, resident of Village Kovilpatti, Taluk Sattur, District Virudhunagar, Tamil Nadu, submit my Ration Card TN-456789 request.
Mobile: [Mobile number]`;

  const nameSel = voiceCommands.findFieldSelectionInLetter(letter, fields, 'name');
  assert.equal(nameSel?.selectedText, 'Murugan');

  const distSel = voiceCommands.findFieldSelectionInLetter(letter, fields, 'district');
  assert.equal(distSel?.selectedText, 'Virudhunagar');

  const cardSel = voiceCommands.findFieldSelectionInLetter(letter, fields, 'ration card');
  assert.equal(cardSel?.selectedText, 'TN-456789');

  const mobileSel = voiceCommands.findFieldSelectionInLetter(letter, fields, 'mobile');
  assert.equal(mobileSel?.selectedText, '[Mobile number]');
});

test('4. createWakeWordListener uses continuous+interimResults and auto-restarts onend only while enabled', async () => {
  const instances = [];
  class MockSpeechRecognition {
    constructor() {
      this.lang = '';
      this.continuous = false;
      this.interimResults = false;
      this.maxAlternatives = 1;
      this.onresult = null;
      this.onerror = null;
      this.onend = null;
      this.started = false;
      this.stopped = false;
      instances.push(this);
    }
    start() {
      this.started = true;
    }
    stop() {
      this.stopped = true;
      this.onend?.();
    }
    abort() {
      this.stopped = true;
    }
  }

  const origWindow = globalThis.window;
  globalThis.window = {
    SpeechRecognition: MockSpeechRecognition,
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  };

  try {
    let keepListening = true;
    let wakeCount = 0;

    assert.equal(speech.isBrowserSpeechRecognitionSupported(), true);

    const listener = speech.createWakeWordListener({
      selectedLanguages: ['hi'],
      shouldKeepListening: () => keepListening,
      onWake: () => {
        wakeCount += 1;
      },
    });

    assert.equal(instances.length, 1);
    assert.equal(instances[0].continuous, true);
    assert.equal(instances[0].interimResults, true);

    // Non-wake interim transcript should NOT trigger wake
    instances[0].onresult({
      resultIndex: 0,
      results: [[{ transcript: 'hello friend' }]],
    });
    assert.equal(wakeCount, 0);

    // Browser stops recognition unexpectedly -> should restart automatically while toggle is ON
    instances[0].onend();
    await new Promise((r) => setTimeout(r, 320));
    assert.equal(instances.length, 2);

    // Wake word in interim results triggers onWake once
    instances[1].onresult({
      resultIndex: 0,
      results: [[{ transcript: 'Arzi' }]],
    });
    assert.equal(wakeCount, 1);

    // After toggle turns OFF, onend must NOT restart recognition
    keepListening = false;
    listener.stop();
    await new Promise((r) => setTimeout(r, 320));
    assert.equal(instances.length, 2);
  } finally {
    if (origWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = origWindow;
    }
  }
});

const audio = await loadTsModule('src/utils/audio.ts');
const types = await loadTsModule('src/types.ts');

test('5. Adaptive RMS VAD calibrates on first 500ms, auto-stops after 1.5s silence, and caps turns at 30s', () => {
  // Quiet room vs noisy room adaptive threshold
  const quietThresh = audio.computeAdaptiveVadThreshold(0.002);
  const noisyThresh = audio.computeAdaptiveVadThreshold(0.025);
  assert.ok(quietThresh >= 0.015);
  assert.ok(noisyThresh > quietThresh * 2);

  // Simulate 500ms calibration in a moderately noisy room (RMS ~0.012)
  const vad = audio.createAdaptiveVadMonitor(0, {
    calibrationMs: 500,
    silenceMs: 1500,
    maxDurationMs: 30_000,
    noSpeechTimeoutMs: 6000,
  });

  for (let t = 50; t < 500; t += 50) {
    const res = vad.update(0.012, t);
    assert.equal(res.action, 'continue');
    assert.equal(res.calibrated, false);
  }

  // Calibration finishes at 500ms; ambient noise at 0.014 stays below threshold
  const calStep = vad.update(0.014, 500);
  assert.equal(calStep.calibrated, true);
  assert.equal(calStep.hasDetectedSpeech, false);
  assert.equal(calStep.action, 'continue');

  // User speaks loudly (RMS 0.09) from 600ms to 1200ms (sustained >= 600ms burst)
  assert.equal(vad.update(0.09, 600).hasDetectedSpeech, false);
  const speechStep = vad.update(0.08, 1200);
  assert.equal(speechStep.hasDetectedSpeech, true);
  assert.equal(speechStep.action, 'continue');

  // Silence begins at 1250ms; still recording at 2650ms (1400ms silence)
  assert.equal(vad.update(0.01, 1250).action, 'continue');
  assert.equal(vad.update(0.01, 2650).action, 'continue');

  // Hits 1500ms of silence at 2750ms -> auto-stop with reason 'silence'
  const endStep = vad.update(0.01, 2750);
  assert.equal(endStep.action, 'stop');
  assert.equal(endStep.reason, 'silence');

  // Continuous speech capped at 30s -> reason 'max_duration'
  const longVad = audio.createAdaptiveVadMonitor(0, {
    calibrationMs: 500,
    silenceMs: 1500,
    maxDurationMs: 30_000,
  });
  longVad.update(0.005, 100);
  longVad.update(0.08, 600);
  assert.equal(longVad.update(0.08, 29_950).action, 'continue');
  const maxStep = longVad.update(0.08, 30_000);
  assert.equal(maxStep.action, 'stop');
  assert.equal(maxStep.reason, 'max_duration');

  // Zero speech past noSpeechTimeoutMs -> reason 'no_speech'
  const silentVad = audio.createAdaptiveVadMonitor(0, {
    calibrationMs: 500,
    silenceMs: 1500,
    noSpeechTimeoutMs: 6000,
  });
  silentVad.update(0.004, 100);
  assert.equal(silentVad.update(0.004, 6000).action, 'continue');
  const noSpeechStep = silentVad.update(0.004, 6500);
  assert.equal(noSpeechStep.action, 'stop');
  assert.equal(noSpeechStep.reason, 'no_speech');
});

test('6. runBrowserSpeechRecognition auto-stops after silence and resolves transcript without manual tap', async () => {
  const instances = [];
  class MockSpeechRecognition {
    constructor() {
      this.lang = '';
      this.continuous = false;
      this.interimResults = false;
      this.maxAlternatives = 1;
      this.onresult = null;
      this.onspeechstart = null;
      this.onspeechend = null;
      this.onerror = null;
      this.onend = null;
      this.stopped = false;
      instances.push(this);
    }
    start() {}
    stop() {
      this.stopped = true;
      this.onend?.();
    }
    abort() {
      this.stopped = true;
    }
  }

  const origWindow = globalThis.window;
  globalThis.window = {
    SpeechRecognition: MockSpeechRecognition,
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  };

  try {
    let autoReason = null;
    const handle = speech.runBrowserSpeechRecognition(['en'], {
      silenceMs: 80,
      maxDurationMs: 5000,
      noSpeechTimeoutMs: 2000,
      onAutoEnd: (reason) => {
        autoReason = reason;
      },
    });

    assert.equal(instances.length, 1);
    instances[0].onspeechstart?.();
    instances[0].onresult({
      results: [[{ transcript: 'My pension stopped three months ago' }]],
    });

    // No manual stop() called: should auto-stop after silenceMs
    const transcript = await handle.resultPromise;
    assert.equal(transcript, 'My pension stopped three months ago');
    assert.equal(autoReason, 'silence');
    assert.equal(instances[0].stopped, true);
  } finally {
    if (origWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = origWindow;
    }
  }
});

test('7. Recognizes stop-loop commands (stop, ruko, nillu, niruthu, and native scripts)', () => {
  for (const phrase of [
    'stop',
    'ruko',
    'nillu',
    'niruthu',
    'रुको',
    'நில்லு',
    'நிறுத்து',
    'থামো',
    'ఆపు',
    'थांबा',
    'ನಿಲ್ಲು',
    'നിർത്തൂ',
    'રોકો',
    'ਰੁਕੋ',
    'ଅଟକ',
    'ৰখ',
    'رکو',
  ]) {
    assert.equal(
      voiceCommands.isStopConversationCommand(phrase),
      true,
      `Expected "${phrase}" to match stop command`
    );
  }

  assert.equal(
    voiceCommands.isStopConversationCommand('My pension stopped in May'),
    false
  );
});

test('8. Parses ready-letter commands (read, download, WhatsApp, start again) across all 13 languages', () => {
  const readSamples = [
    'read',
    'read the full letter',
    'पढ़ो',
    'படி',
    'পড়ো',
    'చదువు',
    'वाचा',
    'ಓದು',
    'വായിക്കൂ',
    'વાંચો',
    'ਪੜ੍ਹੋ',
    'ପଢ଼',
    'পঢ়া',
    'پڑھو',
  ];
  for (const s of readSamples) {
    assert.deepEqual(
      voiceCommands.parseReadyLetterCommand(s),
      { type: 'read' },
      `Failed read command for: ${s}`
    );
  }

  const downloadSamples = [
    'download',
    'डाउनलोड',
    'பதிவிறக்கு',
    'ডাউনলোড',
    'డౌన్‌లోడ్',
    'डाऊनलोड',
    'ಡೌನ್‌ಲೋಡ್',
    'ഡൗൺലോഡ്',
    'ડાઉનલોડ',
    'ਡਾਊਨਲੋਡ',
    'ଡାଉନଲୋଡ୍',
    'ডাউনলোড কৰক',
    'ڈاؤن لوڈ',
  ];
  for (const s of downloadSamples) {
    assert.deepEqual(
      voiceCommands.parseReadyLetterCommand(s),
      { type: 'download' },
      `Failed download command for: ${s}`
    );
  }

  const whatsappSamples = [
    'WhatsApp',
    'भेजो',
    'வாட்ஸ்அப்',
    'পাঠাও',
    'వాట్సాప్',
    'पाठवा',
    'ವಾಟ್ಸಾಪ್',
    'വാട്സ്ആപ്പ്',
    'મોકલો',
    'ਭੇਜੋ',
    'ପଠାଅ',
    'পঠিয়াওক',
    'واٹس ایپ',
  ];
  for (const s of whatsappSamples) {
    assert.deepEqual(
      voiceCommands.parseReadyLetterCommand(s),
      { type: 'whatsapp' },
      `Failed whatsapp command for: ${s}`
    );
  }

  const restartSamples = [
    'start again',
    'नई अर्ज़ी',
    'மீண்டும் தொடங்கு',
    'আবার শুরু',
    'మళ్ళీ ప్రారంభించు',
    'पुन्हा सुरू',
    'ಮತ್ತೆ ಪ್ರಾರಂಭಿಸಿ',
    'വീണ്ടും തുടങ്ങൂ',
    'ફરીથી શરૂ',
    'ਦੁਬਾਰਾ ਸ਼ੁਰੂ',
    'ପୁଣି ଆରମ୍ଭ',
    'আকৌ আৰম্ভ',
    'دوبارہ شروع',
  ];
  for (const s of restartSamples) {
    assert.deepEqual(
      voiceCommands.parseReadyLetterCommand(s),
      { type: 'start_again' },
      `Failed start_again command for: ${s}`
    );
  }
});

test('9. Provides localized hands-free greetings, ready prompts, and mic state labels for all 13 languages', () => {
  for (const lang of types.LANGUAGE_OPTIONS) {
    assert.ok(voiceCommands.getHandsFreeGreeting(lang.code).length > 5);
    assert.ok(voiceCommands.getReadyLetterActionPrompt(lang.code).length > 10);
    for (const state of ['idle', 'listening', 'thinking', 'speaking']) {
      assert.ok(
        voiceCommands.getMicStateLabel(lang.code, state).length > 2,
        `Missing mic state label for ${lang.code}/${state}`
      );
    }
  }
});

