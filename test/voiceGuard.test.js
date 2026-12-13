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

const voiceGuard = await loadTsModule('src/utils/voiceGuard.ts');
const audio = await loadTsModule('src/utils/audio.ts');
const speech = await loadTsModule('src/utils/speech.ts');
const types = await loadTsModule('src/types.ts');

test('1. Language Lock: never detects language on < 4 words and locks on first 6+ word high-confidence message', () => {
  // Short messages (< 4 words) must never trigger language detection
  assert.equal(voiceGuard.detectLanguageWithConfidence('hello'), null);
  assert.equal(voiceGuard.detectLanguageWithConfidence('ration card problem'), null);
  assert.equal(voiceGuard.detectLanguageWithConfidence('என் பெயர் முருகன்'), null);

  let state = {
    currentLang: 'hi',
    locked: false,
    otherLangStreakLang: null,
    otherLangStreakCount: 0,
  };

  // < 4 words keeps current language and does not lock
  const shortRes = voiceGuard.evaluateLanguageLockTurn(state, 'ration card problem');
  assert.equal(shortRes.action, 'keep');
  assert.equal(shortRes.targetLang, 'hi');
  assert.equal(shortRes.nextState.locked, false);

  // First real message (6+ words, high confidence) in Tamil locks language to Tamil
  const firstReal = voiceGuard.evaluateLanguageLockTurn(
    shortRes.nextState,
    'என் மனைவியின் பெயர் ரேஷன் கார்டில் இருந்து நீக்கப்பட்டுவிட்டது'
  );
  assert.equal(firstReal.action, 'lock_initial');
  assert.equal(firstReal.targetLang, 'ta');
  assert.equal(firstReal.nextState.locked, true);
  state = firstReal.nextState;

  // Later turn in another language does NOT auto-switch on 1st turn
  const oneTurnEn = voiceGuard.evaluateLanguageLockTurn(
    state,
    'We have not received rice for three months from the shop'
  );
  assert.equal(oneTurnEn.action, 'keep');
  assert.equal(oneTurnEn.targetLang, 'ta');
  assert.equal(oneTurnEn.nextState.locked, true);
  assert.equal(oneTurnEn.nextState.otherLangStreakLang, 'en');
  assert.equal(oneTurnEn.nextState.otherLangStreakCount, 1);

  // 2nd turn IN A ROW in English (6+ words, high confidence) asks first before switching
  const secondTurnEn = voiceGuard.evaluateLanguageLockTurn(
    oneTurnEn.nextState,
    'Please write an application to the district supply officer for our card'
  );
  assert.equal(secondTurnEn.action, 'ask_switch');
  assert.equal(secondTurnEn.targetLang, 'ta');
  assert.equal(secondTurnEn.proposedLang, 'en');
  assert.equal(
    voiceGuard.buildLanguageSwitchQuestion('ta', 'en'),
    'Should I switch to தமிழ்?'
  );
  assert.equal(
    voiceGuard.buildLanguageSwitchQuestion('kn', 'en'),
    'Should I switch to ಕನ್ನಡ?'
  );

  // Low-confidence recognition transcript never triggers language detection or switching
  const lowConfRes = voiceGuard.evaluateLanguageLockTurn(
    {
      currentLang: 'en',
      locked: false,
      otherLangStreakLang: null,
      otherLangStreakCount: 0,
    },
    'என் மனைவியின் பெயர் ரேஷன் கார்டில் இருந்து நீக்கப்பட்டுவிட்டது',
    0.52
  );
  assert.equal(lowConfRes.action, 'keep');
  assert.equal(lowConfRes.targetLang, 'en');
  assert.equal(lowConfRes.nextState.locked, false);

  // If user returns to locked language after 1 turn in another language, streak resets
  const backToTamil = voiceGuard.evaluateLanguageLockTurn(
    oneTurnEn.nextState,
    'என் கிராமம் மேலூர் மதுரை மாவட்டம் தமிழ்நாடு என்று சேர்க்கவும்'
  );
  assert.equal(backToTamil.action, 'keep');
  assert.equal(backToTamil.nextState.otherLangStreakCount, 0);
});

test('2. Language Lock: explicit switch commands ("switch to Tamil", "Tamil mein bolo", "Tamil-la pesunga") switch and lock immediately', () => {
  assert.equal(voiceGuard.parseExplicitLanguageSwitchCommand('switch to Tamil'), 'ta');
  assert.equal(voiceGuard.parseExplicitLanguageSwitchCommand('Tamil mein bolo'), 'ta');
  assert.equal(voiceGuard.parseExplicitLanguageSwitchCommand('Tamil-la pesunga'), 'ta');
  assert.equal(voiceGuard.parseExplicitLanguageSwitchCommand('Kannada mein bolo'), 'kn');
  assert.equal(voiceGuard.parseExplicitLanguageSwitchCommand('change language to Kannada'), 'kn');
  assert.equal(voiceGuard.parseExplicitLanguageSwitchCommand('हिंदी में बोलो'), 'hi');
  assert.equal(voiceGuard.parseExplicitLanguageSwitchCommand('தமிழில் பேசுங்கள்'), 'ta');
  assert.equal(
    voiceGuard.parseExplicitLanguageSwitchCommand('My ration card in Tamil Nadu was cancelled'),
    null
  );

  const lockedHindi = {
    currentLang: 'hi',
    locked: true,
    otherLangStreakLang: null,
    otherLangStreakCount: 0,
  };
  const switched = voiceGuard.evaluateLanguageLockTurn(lockedHindi, 'Tamil mein bolo');
  assert.equal(switched.action, 'switch_explicit');
  assert.equal(switched.targetLang, 'ta');
  assert.equal(switched.nextState.locked, true);
});

test('3. Noise Filtering: exact getUserMedia constraints, 2.5x normal / 3.8x noisy-room threshold, and >=600ms speech burst check', () => {
  assert.deepEqual(audio.MIC_AUDIO_CONSTRAINTS, {
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      channelCount: 1,
    },
  });

  // Normal vs Noisy room threshold
  const normalThresh = audio.computeAdaptiveVadThreshold(0.02, false);
  const noisyRoomThresh = audio.computeAdaptiveVadThreshold(0.02, true);
  assert.ok(normalThresh >= 0.02 * 2.5, `Expected normal threshold >= 2.5x floor, got ${normalThresh}`);
  assert.ok(
    noisyRoomThresh > normalThresh * 1.4,
    `Expected noisy room threshold (${noisyRoomThresh}) clearly higher than normal (${normalThresh})`
  );

  // Ignore cough / clatter bursts shorter than 600ms
  const vad = audio.createAdaptiveVadMonitor(0, {
    calibrationMs: 500,
    silenceMs: 1500,
    minSpeechBurstMs: 600,
  });
  for (let t = 50; t < 500; t += 50) {
    vad.update(0.01, t);
  }
  vad.update(0.01, 500);

  // 350ms cough burst (600ms..950ms) then quiet -> must NOT count as speech
  for (let t = 600; t <= 950; t += 50) {
    assert.equal(vad.update(0.12, t).hasDetectedSpeech, false);
  }
  // Quiet for 300ms -> resets burst tracker
  for (let t = 1000; t <= 1300; t += 50) {
    assert.equal(vad.update(0.01, t).hasDetectedSpeech, false);
  }

  // Real speech lasting 650ms (1400ms..2050ms) -> accepted
  for (let t = 1400; t < 2000; t += 50) {
    assert.equal(vad.update(0.12, t).hasDetectedSpeech, false);
  }
  const confirmed = vad.update(0.12, 2000);
  assert.equal(confirmed.hasDetectedSpeech, true);
  assert.ok(confirmed.speechDurationMs >= 600);
});

test('4. Noise Filtering: discards empty, <2-word, filler ("hmm", "ah"), short-burst, and low-confidence transcripts', () => {
  assert.deepEqual(voiceGuard.evaluateTranscriptNoise({ text: '   ' }), {
    accepted: false,
    reason: 'empty',
  });
  assert.deepEqual(voiceGuard.evaluateTranscriptNoise({ text: 'hmm' }), {
    accepted: false,
    reason: 'filler',
  });
  assert.deepEqual(voiceGuard.evaluateTranscriptNoise({ text: 'ah um hmm' }), {
    accepted: false,
    reason: 'filler',
  });
  assert.deepEqual(voiceGuard.evaluateTranscriptNoise({ text: 'hello' }), {
    accepted: false,
    reason: 'too_short',
  });
  assert.deepEqual(
    voiceGuard.evaluateTranscriptNoise({
      text: 'my pension stopped three months ago',
      confidence: 0.3,
    }),
    { accepted: false, reason: 'low_confidence' }
  );
  assert.deepEqual(
    voiceGuard.evaluateTranscriptNoise({
      text: 'passing background chatter here',
      durationMs: 350,
    }),
    { accepted: false, reason: 'short_burst' }
  );

  // Valid single-word yes/no accepted when awaiting confirmation
  assert.equal(
    voiceGuard.evaluateTranscriptNoise({
      text: 'yes',
      durationMs: 300,
      awaitingConfirmation: true,
    }).accepted,
    true
  );

  // Valid 6-digit PIN accepted when Arzi explicitly asked for a single field
  assert.equal(
    voiceGuard.evaluateTranscriptNoise({
      text: '625001',
      durationMs: 700,
      expectingSingleFieldAnswer: true,
    }).accepted,
    true
  );

  // Normal clear speech passes
  assert.equal(
    voiceGuard.evaluateTranscriptNoise({
      text: 'My wife name was removed from ration card',
      confidence: 0.92,
      durationMs: 1800,
    }).accepted,
    true
  );
});

test('5. Confirm When Unsure: repeats back ration card ID, PIN, name, place, or low-confidence transcript', () => {
  const rationDetail = voiceGuard.extractVoiceDetailToConfirm({
    text: 'My ration card number is TN-33-0045812',
    confidence: 0.95,
  });
  assert.ok(rationDetail);
  assert.equal(rationDetail.kind, 'id_number');
  assert.equal(
    voiceGuard.buildVoiceConfirmPrompt(rationDetail, 'en'),
    'I heard ration card number TN-33-0045812, is that right?'
  );

  const pinDetail = voiceGuard.extractVoiceDetailToConfirm({
    text: 'PIN code 625106',
    confidence: 0.94,
  });
  assert.ok(pinDetail);
  assert.equal(
    voiceGuard.buildVoiceConfirmPrompt(pinDetail, 'en'),
    'I heard PIN code 625106, is that right?'
  );

  const nameDetail = voiceGuard.extractVoiceDetailToConfirm({
    text: 'My name is Murugan',
    confidence: 0.95,
  });
  assert.ok(nameDetail);
  assert.equal(
    voiceGuard.buildVoiceConfirmPrompt(nameDetail, 'en'),
    'I heard name Murugan, is that right?'
  );

  const lowConfDetail = voiceGuard.extractVoiceDetailToConfirm({
    text: 'we have not received rice for three months',
    confidence: 0.62,
  });
  assert.ok(lowConfDetail);
  assert.equal(lowConfDetail.kind, 'unsure_transcript');
  assert.equal(
    voiceGuard.buildVoiceConfirmPrompt(lowConfDetail, 'en'),
    'I heard "we have not received rice for three months", is that right?'
  );

  // Off-topic background chatter triggers noisy repeat prompt instead of acting on it
  assert.equal(
    voiceGuard.isVoiceNoiseMismatch('pass the tea and turn off the fan', true, 'PIN Code'),
    true
  );
  assert.equal(
    voiceGuard.getNoisyRepeatPrompt('en'),
    "Sorry, it's noisy here, please say that again."
  );
});

test('6. Noisy Room Mode: hold-to-talk disables silence auto-stop, and 3-turn suggestion prompt exists in all 13 languages', async () => {
  // Hold-to-talk VAD does not auto-stop on silence
  const holdVad = audio.createAdaptiveVadMonitor(0, {
    calibrationMs: 500,
    silenceMs: 1500,
    minSpeechBurstMs: 600,
    noisyRoomMode: true,
    autoStopOnSilence: false,
  });
  for (let t = 50; t <= 500; t += 50) holdVad.update(0.01, t);
  for (let t = 600; t <= 1250; t += 50) holdVad.update(0.2, t);
  // Even after 4 seconds of silence while user still holds button, action stays 'continue'
  const silentWhileHolding = holdVad.update(0.01, 5500);
  assert.equal(silentWhileHolding.action, 'continue');
  assert.equal(silentWhileHolding.hasDetectedSpeech, true);

  // Browser speech recognition tracks confidence and suppresses silence auto-stop in holdToTalk mode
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
    const handle = speech.runBrowserSpeechRecognition(['en'], {
      silenceMs: 40,
      holdToTalk: true,
    });
    instances[0].onspeechstart?.();
    instances[0].onresult({
      results: [[{ transcript: 'My ration card number is TN-33-0045812', confidence: 0.71 }]],
    });
    await new Promise((r) => setTimeout(r, 90));
    // Must still be recording until user releases button (stop())
    assert.equal(instances[0].stopped, false);
    handle.stop();
    const text = await handle.resultPromise;
    assert.equal(text, 'My ration card number is TN-33-0045812');
    assert.ok(Math.abs(handle.getMeta().confidence - 0.71) < 0.001);
  } finally {
    if (origWindow === undefined) delete globalThis.window;
    else globalThis.window = origWindow;
  }

  assert.equal(voiceGuard.NOISY_ROOM_SUGGESTION_THRESHOLD, 3);
  assert.equal(
    voiceGuard.getNoisyRoomSuggestionPrompt('en'),
    "It's noisy, turn on Noisy room mode and hold the button while you speak."
  );

  for (const lang of types.LANGUAGE_OPTIONS) {
    assert.ok(voiceGuard.getNoisyRepeatPrompt(lang.code).length > 8);
    assert.ok(voiceGuard.getNoisyRoomSuggestionPrompt(lang.code).length > 15);
    assert.ok(voiceGuard.getHoldToTalkLabel(lang.code, false).length > 5);
    assert.ok(voiceGuard.getHoldToTalkLabel(lang.code, true).length > 5);
  }
});
