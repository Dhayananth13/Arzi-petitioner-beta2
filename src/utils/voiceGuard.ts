/**
 * Voice Guard: Language Lock, Crowded-Room Noise Filtering,
 * Unsure/Key-Detail Repeat-Back Confirmation, and Noisy Room Mode helpers.
 *
 * Pure, deterministic TypeScript module (zero DOM/network side effects)
 * so every rule is fast and unit-testable.
 */

import { LANGUAGE_OPTIONS_BY_CODE, LanguageCode } from '../types';
import { detectLanguageFromText, isOffTopicUtterance } from './caseEngine';

// ---------------------------------------------------------------------------
// 1. Word counting & language detection with confidence
// ---------------------------------------------------------------------------

/** Counts meaningful spoken/typed words across Latin and Indic scripts. */
export function countWords(text: string): number {
  const cleaned = text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[.,!?;:"'()[\]{}।॥؟،–—]/g, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter((token) => token.length > 0).length;
}

export interface DetectedLanguageResult {
  lang: LanguageCode;
  confidence: 'high' | 'medium';
  wordCount: number;
}

const NATIVE_SCRIPT_REGEX: ReadonlyArray<{ lang: LanguageCode; regex: RegExp }> = [
  { lang: 'ur', regex: /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/g },
  { lang: 'kn', regex: /[\u0C80-\u0CFF]/g },
  { lang: 'ml', regex: /[\u0D00-\u0D7F]/g },
  { lang: 'gu', regex: /[\u0A80-\u0AFF]/g },
  { lang: 'pa', regex: /[\u0A00-\u0A7F]/g },
  { lang: 'or', regex: /[\u0B00-\u0B7F]/g },
  { lang: 'ta', regex: /[\u0B80-\u0BFF]/g },
  { lang: 'te', regex: /[\u0C00-\u0C7F]/g },
  { lang: 'bn', regex: /[\u0980-\u09FF]/g },
  { lang: 'hi', regex: /[\u0900-\u097F]/g },
];

const ENGLISH_HIGH_CONF_WORDS =
  /\b(i|my|me|we|our|you|your|he|she|they|the|is|are|was|were|am|have|has|had|been|not|no|from|for|with|about|since|months?|years?|days?|please|help|need|want|stopped|removed|missing|broken|pending|received|denied|wife|husband|father|mother|ration|pension|card|water|road|village|district|name|number|letter|application|complaint|petition)\b/gi;

/**
 * Runs language detection ONLY on messages with >= 4 words (returns null for < 4 words).
 * Returns high confidence when native script dominates or >= 6 words clearly match a language.
 */
export function detectLanguageWithConfidence(
  text: string
): DetectedLanguageResult | null {
  const trimmed = text.trim();
  const wordCount = countWords(trimmed);
  // Rule: Never run language detection on messages shorter than 4 words.
  if (wordCount < 4) return null;

  const detected = detectLanguageFromText(trimmed);
  if (!detected) return null;

  // Check native script density
  const nonSpaceChars = trimmed.replace(/\s+/g, '').length;
  for (const entry of NATIVE_SCRIPT_REGEX) {
    const matches = trimmed.match(entry.regex);
    if (matches && nonSpaceChars > 0 && matches.length / nonSpaceChars >= 0.45) {
      return {
        lang: detected,
        confidence: wordCount >= 4 ? 'high' : 'medium',
        wordCount,
      };
    }
  }

  // Latin script (English or Romanized Indian language)
  if (detected === 'en') {
    const engMatches = trimmed.match(ENGLISH_HIGH_CONF_WORDS) || [];
    const ratio = engMatches.length / Math.max(1, wordCount);
    const confidence: 'high' | 'medium' =
      wordCount >= 6 && engMatches.length >= 3 && ratio >= 0.4 ? 'high' : 'medium';
    return { lang: 'en', confidence, wordCount };
  }

  // Romanized Indian languages (Hinglish, Tanglish, Kanglish, etc.)
  return {
    lang: detected,
    confidence: wordCount >= 6 ? 'high' : 'medium',
    wordCount,
  };
}

// ---------------------------------------------------------------------------
// 2. Explicit language switch commands ("switch to Tamil", "Tamil mein bolo")
// ---------------------------------------------------------------------------

const LANGUAGE_NAME_PATTERNS: ReadonlyArray<{ code: LanguageCode; pattern: string }> = [
  { code: 'hi', pattern: 'hindi|हिन्दी|हिंदी|হিন্দি|హిందీ|இந்தி|ಹಿಂದಿ|ഹിന്ദി|હિન્દી|ਹਿੰਦੀ|ହିନ୍ଦୀ|ہندی' },
  { code: 'en', pattern: 'english|अंग्रेजी|अंग्रेज़ी|इंग्लिश|இங்கிலீஷ்|ஆங்கிலம்|ইংরেজি|ఇంగ్లీష్|इंग्रजी|ಇಂಗ್ಲಿಷ್|ഇംഗ്ലീഷ്|અંગ્રેજી|ਅੰਗਰੇਜ਼ੀ|ଇଂରାଜୀ|انگریزی' },
  { code: 'ta', pattern: 'tamil|தமிழ்|தமிழில்|तमिल|তامل|తమిళం|ತಮಿಳು|തമിഴ്|તમિલ|ਤਮਿਲ|ତାମିଲ|تمل' },
  { code: 'bn', pattern: 'bengali|bangla|বাংলা|বাংলায়|बंगाली|बांग्ला|বঙালি|బెంగాలీ|ಬಂಗಾಳಿ|ബംഗാളി|બંગાળી|ਬੰਗਾਲੀ|ବଙ୍ଗାଳୀ|بنگالی' },
  { code: 'te', pattern: 'telugu|తెలుగు|తెలుగులో|तेलुगु|तेलुगू|தெலுங்கு|তেলুগু|ತೆಲುಗು|തെലുങ്ക്|તેલુગુ|ਤੇਲਗੂ|ତେଲୁଗୁ|تیلگو' },
  { code: 'mr', pattern: 'marathi|मराठी|मराठीत|माराठी|மராத்தி|মারাঠি|మరాఠీ|ಮರಾಠಿ|മറാഠി|મરાઠી|ਮਰਾਠੀ|ମରାଠୀ|مراٹھی' },
  { code: 'kn', pattern: 'kannada|ಕನ್ನಡ|ಕನ್ನಡದಲ್ಲಿ|कन्नड़|कन्नड|கன்னடம்|কন্নড়|కన్నడ|കന്നഡ|કન્નડ|ਕੰਨੜ|କନ୍ନଡ଼|کنڑ' },
  { code: 'ml', pattern: 'malayalam|മലയാളം|മലയാളത്തിൽ|मलयालम|மலையாளம்|মালায়ালম|మలయాళం|ಮಲಯಾಳಂ|મલયાલમ|ਮਲਿਆਲਮ|ମାଲାୟାଲମ୍|ملیالم' },
  { code: 'gu', pattern: 'gujarati|ગુજરાતી|ગુજરાતીમાં|गुजराती|குஜராத்தி|গুজরাটি|గుజరాతీ|ಗುಜರಾತಿ|ഗുജറാത്തി|ਗੁਜਰਾਤੀ|ଗୁଜୁରାଟୀ|گجراتی' },
  { code: 'pa', pattern: 'punjabi|ਪੰਜਾਬੀ|ਪੰਜਾਬੀ ਵਿੱਚ|पंजाबी|பஞ்சாபி|পাঞ্জাবি|పంజాబీ|ಪಂಜಾಬಿ|പഞ്ചാബി|પંજાબી|ପଞ୍ଜାବୀ|پنجابی' },
  { code: 'or', pattern: 'odia|oriya|ଓଡ଼ିଆ|ଓଡ଼ିଆରେ|ओड़िया|उड़िया|ஒடியா|ওড়িয়া|ఒడియా|ಒಡಿಯಾ|ഒഡിയ|ઓડિયા|ਓਡੀਆ|اوڈیا' },
  { code: 'as', pattern: 'assamese|অসমীয়া|অসমীয়াত|असमिया|அசாமிய|అస్సామీ|ಅಸ್ಸಾಮಿ|അസമീസ്|આસામી|ਅਸਾਮੀ|ଆସାମୀ|آسامی' },
  { code: 'ur', pattern: 'urdu|اردو|اردو میں|उर्दू|உருது|উর্দু|ఉర్దూ|ಉರ್ದು|ഉറുദു|ઉર્દૂ|ਉਰਦੂ|ଉର୍ଦ୍ଦୁ' },
];

const SWITCH_INTENT_REGEX =
  /(?:^|[\s-])(switch\s+(?:to|language\s+to)?|change\s+(?:language\s+)?to|speak\s+(?:in)?|talk\s+(?:in)?|use|bolo|boliye|bolna|bolun|baat\s+karo|baat\s+kijiye|pesu|pesunga|pesungal|maatnadu|matnadu|matadi|cheppu|cheppandi|parayu|parayoo|bola|kaha|kahantu|kotha\s+bolo|mein\s+bolo|me\s+bolo|mein\s+boliye|me\s+baat|la\s+pesu(?:nga|ngal)?|alli\s+matad(?:i|u)|lo\s+chepp(?:u|andi)|te\s+bolo)\b|(?:में\s*(?:बोलो|बोलिए|बात|बदलो)|भाषा\s*बदलो|ல்\s*(?:பேசு|பேசுங்கள்)|மொழி\s*மாற்று|য়\s*(?:বলো|বলুন)|లో\s*(?:మాట్లాడు|చెప్పు)|त\s*(?:बोला|बोल)|ದಲ್ಲಿ\s*(?:ಮಾತನಾಡಿ|ಹೇಳಿ)|ത്തിൽ\s*(?:സംസാരിക്കൂ|പറയൂ)|માં\s*(?:બોલો|વાત)|ਵਿੱਚ\s*(?:ਬੋਲੋ|ਗੱਲ)|ରେ\s*(?:କୁହ|କୁହନ୍ତୁ)|ত\s*(?:কওক|কথা)|میں\s*(?:بولو|بولیں|بات))/i;

/**
 * Detects explicit user requests to switch the conversation language,
 * e.g. "switch to Tamil", "Tamil mein bolo", "தமிழில் பேசுங்கள்", "change language to Hindi".
 */
export function parseExplicitLanguageSwitchCommand(text: string): LanguageCode | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (!SWITCH_INTENT_REGEX.test(trimmed)) return null;

  for (const { code, pattern } of LANGUAGE_NAME_PATTERNS) {
    const regex = new RegExp(`(?:^|[\\s,.;:!?()'"/-])(?:${pattern})(?=$|[\\s,.;:!?()'"/-])`, 'i');
    if (regex.test(trimmed)) {
      return code;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// 3. Language Lock State Machine
// ---------------------------------------------------------------------------

export interface LanguageLockState {
  currentLang: LanguageCode;
  locked: boolean;
  otherLangStreakLang: LanguageCode | null;
  otherLangStreakCount: number;
}

export interface LanguageLockTurnDecision {
  action: 'keep' | 'lock_initial' | 'adopt_unlocked' | 'switch_explicit' | 'ask_switch';
  nextState: LanguageLockState;
  targetLang: LanguageCode;
  proposedLang?: LanguageCode;
}

/**
 * Evaluates a user turn against the Language Lock rules:
 * 1. Explicit switch command ("switch to Tamil", "Tamil mein bolo") -> switch & lock immediately.
 * 2. Messages with < 4 words -> NEVER run language detection, keep current language.
 * 3. When unlocked:
 *    - First real message (6+ words, high confidence) -> set & LOCK language.
 *    - 4-5 word detected message -> adopt language without locking yet.
 * 4. When locked:
 *    - Do NOT auto-switch on later turns.
 *    - Only if 2 turns IN A ROW are clearly in another language (6+ words each, high confidence),
 *      return action: 'ask_switch' so Arzi asks "Should I switch to Tamil?" first.
 */
export const LANGUAGE_DETECT_MIN_CONFIDENCE = 0.65;

export function evaluateLanguageLockTurn(
  state: LanguageLockState,
  text: string,
  recognitionConfidence?: number | null
): LanguageLockTurnDecision {
  // 1. Explicit language switch command always wins (even if locked or short like "switch to Tamil")
  const explicitTarget = parseExplicitLanguageSwitchCommand(text);
  if (explicitTarget) {
    return {
      action: 'switch_explicit',
      targetLang: explicitTarget,
      nextState: {
        currentLang: explicitTarget,
        locked: true,
        otherLangStreakLang: null,
        otherLangStreakCount: 0,
      },
    };
  }

  // 2. Ignore low-confidence voice transcripts for language detection
  if (
    typeof recognitionConfidence === 'number' &&
    Number.isFinite(recognitionConfidence) &&
    recognitionConfidence > 0 &&
    recognitionConfidence < LANGUAGE_DETECT_MIN_CONFIDENCE
  ) {
    return {
      action: 'keep',
      targetLang: state.currentLang,
      nextState: { ...state },
    };
  }

  // 3. Never run language detection on messages shorter than 4 words
  const wordCount = countWords(text);
  if (wordCount < 4) {
    return {
      action: 'keep',
      targetLang: state.currentLang,
      nextState: { ...state },
    };
  }

  const detected = detectLanguageWithConfidence(text);
  if (!detected) {
    return {
      action: 'keep',
      targetLang: state.currentLang,
      nextState: { ...state },
    };
  }

  // 4. Unlocked: lock on first real message (6+ words, high confidence)
  if (!state.locked) {
    if (detected.wordCount >= 6 && detected.confidence === 'high') {
      return {
        action: 'lock_initial',
        targetLang: detected.lang,
        nextState: {
          currentLang: detected.lang,
          locked: true,
          otherLangStreakLang: null,
          otherLangStreakCount: 0,
        },
      };
    }
    return {
      action: 'adopt_unlocked',
      targetLang: detected.lang,
      nextState: {
        currentLang: detected.lang,
        locked: false,
        otherLangStreakLang: null,
        otherLangStreakCount: 0,
      },
    };
  }

  // 5. Locked: never auto-switch silently
  if (detected.lang === state.currentLang) {
    return {
      action: 'keep',
      targetLang: state.currentLang,
      nextState: {
        ...state,
        otherLangStreakLang: null,
        otherLangStreakCount: 0,
      },
    };
  }

  // Another language detected while locked: only count if 6+ words & high confidence
  if (detected.wordCount >= 6 && detected.confidence === 'high') {
    const nextCount =
      state.otherLangStreakLang === detected.lang
        ? state.otherLangStreakCount + 1
        : 1;

    if (nextCount >= 2) {
      return {
        action: 'ask_switch',
        targetLang: state.currentLang,
        proposedLang: detected.lang,
        nextState: {
          ...state,
          otherLangStreakLang: null,
          otherLangStreakCount: 0,
        },
      };
    }

    return {
      action: 'keep',
      targetLang: state.currentLang,
      nextState: {
        ...state,
        otherLangStreakLang: detected.lang,
        otherLangStreakCount: nextCount,
      },
    };
  }

  // Low-confidence or < 6 word alternate-language turn: keep locked, reset streak
  return {
    action: 'keep',
    targetLang: state.currentLang,
    nextState: {
      ...state,
      otherLangStreakLang: null,
      otherLangStreakCount: 0,
    },
  };
}

export function buildLanguageSwitchQuestion(
  proposedLang: LanguageCode,
  currentLang: LanguageCode
): string {
  const langOption = LANGUAGE_OPTIONS_BY_CODE.get(proposedLang);
  const nameEn = langOption?.name || proposedLang;
  const nativeName = langOption?.nativeName || nameEn;

  switch (currentLang) {
    case 'hi':
      return `क्या मैं ${nativeName} में बदल दूँ?`;
    case 'ta':
      return `நான் ${nativeName} மொழிக்கு மாறவா?`;
    case 'bn':
      return `আমি কি ${nativeName} ভাষায় বদলে দেব?`;
    case 'te':
      return `నేను ${nativeName} భాషలోకి మారాలా?`;
    case 'mr':
      return `मी ${nativeName} भाषेत बदलू का?`;
    case 'kn':
      return `ನಾನು ${nativeName} ಭಾಷೆಗೆ ಬದಲಾಯಿಸಲೇ?`;
    case 'ml':
      return `ഞാൻ ${nativeName} ഭാഷയിലേക്ക് മാറട്ടെ?`;
    case 'gu':
      return `શું હું ${nativeName} ભાષામાં બદલું?`;
    case 'pa':
      return `ਕੀ ਮੈਂ ${nativeName} ਭਾਸ਼ਾ ਵਿੱਚ ਬਦਲਾਂ?`;
    case 'or':
      return `ମୁଁ ${nativeName} ଭାଷାକୁ ବଦଳାଇବି କି?`;
    case 'as':
      return `মই ${nativeName} ভাষালৈ সলনি কৰোঁ নেকি?`;
    case 'ur':
      return `کیا میں ${nativeName} میں بدل دوں؟`;
    default:
      return `Should I switch to ${nativeName}?`;
  }
}

export function buildLanguageSwitchedReply(newLang: LanguageCode): string {
  const native = LANGUAGE_OPTIONS_BY_CODE.get(newLang)?.nativeName || newLang;
  switch (newLang) {
    case 'hi':
      return 'ठीक है, अब हम हिन्दी में बात करेंगे। अपनी समस्या बताइए।';
    case 'ta':
      return 'சரி, இனி தமிழில் பேசலாம். உங்கள் பிரச்சனையை சொல்லுங்கள்.';
    case 'bn':
      return 'ঠিক আছে, এখন আমরা বাংলায় কথা বলব। আপনার সমস্যা বলুন।';
    case 'te':
      return 'సరే, ఇక తెలుగులో మాట్లాడుకుందాం. మీ సమస్య చెప్పండి.';
    case 'mr':
      return 'ठीक आहे, आता आपण मराठीत बोलूया. तुमची समस्या सांगा.';
    case 'kn':
      return 'ಸರಿ, ಇನ್ನು ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡೋಣ. ನಿಮ್ಮ ಸಮಸ್ಯೆ ಹೇಳಿ.';
    case 'ml':
      return 'ശരി, ഇനി മലയാളത്തിൽ സംസാരിക്കാം. നിങ്ങളുടെ പ്രശ്നം പറയൂ.';
    case 'gu':
      return 'બરાબર, હવે આપણે ગુજરાતીમાં વાત કરીશું. તમારી સમસ્યા કહો.';
    case 'pa':
      return 'ਠੀਕ ਹੈ, ਹੁਣ ਅਸੀਂ ਪੰਜਾਬੀ ਵਿੱਚ ਗੱਲ ਕਰਾਂਗੇ। ਆਪਣੀ ਸਮੱਸਿਆ ਦੱਸੋ।';
    case 'or':
      return 'ଠିକ୍ ଅଛି, ଏବେ ଆମେ ଓଡ଼ିଆରେ କଥା ହେବା। ଆପଣଙ୍କ ସମସ୍ୟା କୁହନ୍ତୁ।';
    case 'as':
      return 'ঠিক আছে, এতিয়া আমি অসমীয়াত কথা পাতিম। আপোনাৰ সমস্যা কওক।';
    case 'ur':
      return 'ٹھیک ہے، اب ہم اردو میں بات کریں گے۔ اپنا مسئلہ بتائیے۔';
    default:
      return `Okay, switched to ${native}. Please go ahead.`;
  }
}

// ---------------------------------------------------------------------------
// 4. Yes / No Confirmation Parser (all 13 languages + Romanized)
// ---------------------------------------------------------------------------

export function parseVoiceYesNo(text: string): 'yes' | 'no' | null {
  const cleaned = text
    .trim()
    .toLowerCase()
    .replace(/[.,!?।॥؟،]+/g, '')
    .trim();
  if (!cleaned) return null;

  const yesRegex =
    /^(yes|yeah|yep|yup|correct|right|true|ok|okay|sure|fine|go ahead|haan|ha|han|ji|ji haan|haan ji|sahi|theek|theek hai|thik|thik hai|aam|aama|ama|aamam|sari|seri|houdu|howdu|avunu|athe|ho|hoy|hya|haanji|bilkul|हाँ|हां|जी|जी हाँ|सही|सही है|ठीक|ठीक है|ஆம்|ஆமாம்|சரி|হ্যাঁ|ঠিক আছে|అవును|సరే|हो|होय|बरोबर|ಹೌದು|ಸರಿ|അതെ|ശരി|હા|બરાબર|ਹਾਂ|ਠੀਕ ਹੈ|ହଁ|ଠିକ୍ ଅଛି|হয়|ঠিক আছে|جی ہاں|ہاں|ٹھیک ہے|صحیح)(\s+(sir|madam|arzi|please|that's right|it is|hai|ji|da|pa|anna|akka))?$/i;

  const noRegex =
    /^(no|nope|nah|wrong|incorrect|not right|change|change it|nahi|nahin|na|naa|galat|galat hai|illai|illa|ille|thappu|vendam|alla|kadu|kaadu|ledu|nako|bbeda|beda|नहीं|नही|गलत|गलत है|இல்லை|தவறு|না|ভুল|కాదు|తప్పు|नाही|चूक|ಇಲ್ಲ|ತಪ್ಪು|അല്ല|തെറ്റ്|ના|ખોટું|ਨਹੀਂ|ਗਲਤ|ନା|ଭୁଲ୍|নহয়|ভুল|نہیں|غلط)(\s+(sir|madam|arzi|please|wrong|change|it|hai|ji))?$/i;

  if (yesRegex.test(cleaned)) return 'yes';
  if (noRegex.test(cleaned)) return 'no';
  return null;
}

// ---------------------------------------------------------------------------
// 5. Noise Filtering (Transcript validation before Gemini / state mutation)
// ---------------------------------------------------------------------------

export type TranscriptNoiseReason =
  | 'empty'
  | 'too_short'
  | 'filler'
  | 'low_confidence'
  | 'short_burst';

export interface TranscriptNoiseCheckParams {
  text: string;
  confidence?: number | null;
  durationMs?: number | null;
  noisyRoomMode?: boolean;
  /** True when waiting for a yes/no confirmation (allows 1-word yes/no). */
  awaitingConfirmation?: boolean;
  /** True when the letter is ready and 1-word commands ("read", "download", "WhatsApp") are valid. */
  allowReadyCommands?: boolean;
  /** True when hands-free is active and 1-word stop commands ("stop", "ruko") are valid. */
  allowStopCommands?: boolean;
  /** True when Arzi explicitly asked for a single short field (e.g. PIN, ID, village, name). */
  expectingSingleFieldAnswer?: boolean;
}

export interface TranscriptNoiseDecision {
  accepted: boolean;
  reason?: TranscriptNoiseReason;
}

const FILLER_TOKENS = new Set([
  'hmm', 'hm', 'hmmm', 'mhm', 'mm', 'mmm', 'ah', 'ahh', 'aah', 'uh', 'uhh',
  'um', 'umm', 'er', 'erm', 'oh', 'ohh', 'eh', 'huh', 'hah', 'haah', 'shh',
  'tsk', 'pff', 'ooh', 'ooo', 'aaa', 'eee', 'la', 'na', 'ya', 'yo',
  'noise', 'inaudible', 'silence', 'cough', 'laughter', 'music', 'static',
  'हम्म', 'हूँ', 'आह', 'उम्म', 'अरे', 'ओह',
  'உம்', 'ஆ', 'ம்', 'ஹ்ம்',
  'হুম', 'আহ', 'উম',
  'ఉమ్', 'ఆహ్', 'హ్మ్',
  'हं', 'उं',
  'ಹ್ಮ್', 'ಆಹ್',
  'ഉം', 'ആഹ്',
  'હમ્મ', 'આહ',
  'ਹਮ', 'ਆਹ',
  'ହୁଁ', 'ଆଃ',
  'ہوں', 'آہ',
]);

const SINGLE_WORD_VOICE_COMMANDS_REGEX =
  /^(stop|ruko|nillu|niruthu|read|download|whatsapp|restart|cancel|रुको|நில்லு|நிறுத்து|पढ़ो|படி|डाउनलोड|பதிவிறக்கு|भेजो|வாட்ஸ்அப்|থামো|ఆపు|थांबा|ನಿಲ್ಲು|നിർത്തൂ|રોકો|ਰੁਕੋ|ଅଟକ|ৰখ|رکو|পড়ো|చదువు|वाचा|ಓದು|വായിക്കൂ|વાંચો|ਪੜ੍ਹੋ|ପଢ଼|পঢ়া|پڑھو|ডাউনলোড|డౌన్‌లోడ్|डाऊनलोड|ಡೌನ್‌ಲೋಡ್|ഡൗൺലോഡ്|ડાઉનલોડ|ਡਾਊਨਲੋਡ|ଡାଉନଲୋଡ୍|ڈاؤن لوڈ|পাঠাও|వాట్సాప్|पाठवा|ವಾಟ್ಸಾಪ್|വാട്സ്ആപ്പ്|મોકલો|ਭੇਜੋ|ପଠାଅ|واٹس ایپ)$/i;

const SINGLE_WORD_DIRECT_VALUE_REGEX =
  /^([1-9]\d{5}|[A-Z]{1,4}[-/\s]?\d{2,10}(?:[-/\s]?\d{2,10})?|\d{6,14})$/i;

export const MIN_SPEECH_BURST_MS = 600;
export const NORMAL_CONFIDENCE_FLOOR = 0.45;
export const NOISY_ROOM_CONFIDENCE_FLOOR = 0.58;

/**
 * Discards empty, < 2 word (unless valid command/yes-no/direct field value),
 * mostly-filler ("hmm", "ah"), short-burst (< 600ms), or low-confidence transcripts.
 */
export function evaluateTranscriptNoise(
  params: TranscriptNoiseCheckParams
): TranscriptNoiseDecision {
  const raw = (params.text || '').trim();
  const cleaned = raw
    .replace(/^\[(?:noise|silence|inaudible|background\s+noise|music|cough)\]$/i, '')
    .replace(/[.,!?;:"'()[\]{}।॥؟،]+/g, ' ')
    .trim();

  if (!cleaned) {
    return { accepted: false, reason: 'empty' };
  }

  const tokens = cleaned
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 0);

  if (tokens.length === 0) {
    return { accepted: false, reason: 'empty' };
  }

  // Mostly filler check ("hmm", "ah", "um ah", "hmm ok" with >50% fillers)
  const fillerCount = tokens.filter((token) => {
    const normalized = token.replace(/(.)\1{2,}/g, '$1$1');
    return FILLER_TOKENS.has(token) || FILLER_TOKENS.has(normalized);
  }).length;

  if (fillerCount === tokens.length || (tokens.length <= 3 && fillerCount / tokens.length >= 0.6)) {
    return { accepted: false, reason: 'filler' };
  }

  // Low recognition confidence check (when recognizer reports a positive confidence score)
  const confFloor = params.noisyRoomMode
    ? NOISY_ROOM_CONFIDENCE_FLOOR
    : NORMAL_CONFIDENCE_FLOOR;
  if (
    typeof params.confidence === 'number' &&
    Number.isFinite(params.confidence) &&
    params.confidence > 0 &&
    params.confidence < confFloor
  ) {
    return { accepted: false, reason: 'low_confidence' };
  }

  // Valid short confirmations/commands bypass the 2-word and 600ms burst checks
  const isValidYesNo = Boolean(params.awaitingConfirmation && parseVoiceYesNo(cleaned));
  const isValidSingleCmd =
    (Boolean(params.allowReadyCommands) || Boolean(params.allowStopCommands)) &&
    SINGLE_WORD_VOICE_COMMANDS_REGEX.test(cleaned);
  const isValidDirectFieldValue =
    Boolean(params.expectingSingleFieldAnswer) &&
    (SINGLE_WORD_DIRECT_VALUE_REGEX.test(cleaned) ||
      (tokens.length === 1 &&
        tokens[0].length >= 3 &&
        (params.confidence === null ||
          params.confidence === undefined ||
          params.confidence === 0 ||
          params.confidence >= 0.72)));

  // Ignore speech bursts shorter than 600ms (coughs, clatter, passing words)
  if (
    typeof params.durationMs === 'number' &&
    Number.isFinite(params.durationMs) &&
    params.durationMs > 0 &&
    params.durationMs < MIN_SPEECH_BURST_MS &&
    !isValidYesNo &&
    !isValidSingleCmd
  ) {
    return { accepted: false, reason: 'short_burst' };
  }

  // Discard transcripts under 2 words (unless explicitly valid yes/no, command, or asked field answer)
  if (tokens.length < 2 && !isValidYesNo && !isValidSingleCmd && !isValidDirectFieldValue) {
    return { accepted: false, reason: 'too_short' };
  }

  return { accepted: true };
}

// ---------------------------------------------------------------------------
// 6. Off-Topic / Background Chatter Noise Mismatch
// ---------------------------------------------------------------------------

const AMBIENT_CHATTER_REGEX =
  /\b(pass\s+the|turn\s+(?:on|off)\s+the\s+(?:fan|tv|light|ac)|where\s+(?:is|are)\s+my\s+(?:keys?|phone|bag|chai|tea|coffee)|bring\s+(?:water|tea|chai|coffee|food)|come\s+(?:here|fast|sit|inside)|sit\s+down|shut\s+the\s+door|open\s+the\s+door|dinner\s+is\s+ready|lunch\s+is\s+ready|what\s+time\s+is\s+it|check\s+the\s+score|who\s+won\s+the\s+match|buy\s+vegetables|go\s+to\s+the\s+market|call\s+me\s+later|battery\s+is\s+low|nice\s+weather|good\s+afternoon|good\s+evening|happy\s+birthday)\b|(?:चाय\s*लाओ|पंखा\s*(?:बंद|चला)|दरवाजा\s*बंद|खाना\s*बन|कितने\s*बजे|मैच\s*कौन|டீ\s*கொடு|ஃபேன்\s*போடு|கதவை\s*மூடு|எத்தனை\s*மணி)/i;

const CIVIC_OR_ANSWER_HINT_REGEX =
  /pension|पेंशन|पेन्शन|ஓய்வூதியம்|ration|rashan|राशन|रेशन|ரேஷன்|rice|arisi|அரிசி|chawal|चावल|land|जमीन|ज़मीन|நிலம்|patta|பட்டா|khasra|khata|rti|सूचना|mgnrega|nrega|मनरेगा|wage|मजदूरी|kisan|किसान|police|पुलिस|fir|theft|fraud|consumer|bank|बैंक|passbook|scholarship|छात्रवृत्ति|hospital|अस्पताल|water|पानी|தண்ணீர்|road|सड़क|சாலை|electricity|बिजली|மின்சாரம்|drain|नाली|certificate|प्रमाण|complaint|petition|application|arzi|अर्ज़ी|शिकायत|name|naam|peyar|hesaru|village|ward|taluk|block|district|state|pin\s*code|pincode|number|card|id|father|mother|wife|husband|son|daughter|help|problem|issue|stopped|removed|missing|months?|years?|नाम|गाँव|गांव|वार्ड|जिला|तालुका|पिन|பெயர்|கிராமம்|மாவட்டம்|வட்டம்|கார்டு|பின்|\d{5,}/i;

/**
 * Returns true if a voice transcript looks like random off-topic chatter or background
 * conversation that doesn't match Arzi's civic petition flow.
 */
export function isVoiceNoiseMismatch(
  text: string,
  hasActiveCase: boolean,
  currentlyAskedField?: string | null
): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;

  // Explicit language switch commands are never noise mismatches
  if (parseExplicitLanguageSwitchCommand(trimmed)) return false;

  // If Arzi is asking for a field and the user gave digits or a short proper answer without explicit off-topic keywords
  const hasCivicOrFieldHint = CIVIC_OR_ANSWER_HINT_REGEX.test(trimmed);

  // Explicit off-topic requests (jokes, weather, cricket, movies, etc.) are always mismatches on voice
  if (isOffTopicUtterance(trimmed, hasActiveCase)) {
    return true;
  }

  // Ambient background chatter ("pass the tea", "turn off the fan", "come sit here")
  if (AMBIENT_CHATTER_REGEX.test(trimmed) && !hasCivicOrFieldHint) {
    return true;
  }

  // If asking for PIN / ID number specifically and ambient chatter has zero digits and zero civic words
  if (
    currentlyAskedField &&
    /pin|id|number|card|mobile/i.test(currentlyAskedField) &&
    AMBIENT_CHATTER_REGEX.test(trimmed)
  ) {
    return true;
  }

  return false;
}

export function getNoisyRepeatPrompt(lang: LanguageCode): string {
  switch (lang) {
    case 'hi':
      return 'माफ़ कीजिए, यहाँ शोर है, कृपया फिर से कहिए।';
    case 'ta':
      return 'மன்னிக்கவும், இங்கே சத்தம் அதிகமாக உள்ளது, தயவுசெய்து மீண்டும் சொல்லுங்கள்.';
    case 'bn':
      return 'দুঃখিত, এখানে অনেক শব্দ হচ্ছে, অনুগ্রহ করে আবার বলুন।';
    case 'te':
      return 'క్షమించండి, ఇక్కడ శబ్దం ఎక్కువగా ఉంది, దయచేసి మళ్ళీ చెప్పండి.';
    case 'mr':
      return 'माफ करा, इथे आवाज जास्त आहे, कृपया पुन्हा सांगा.';
    case 'kn':
      return 'ಕ್ಷಮಿಸಿ, ಇಲ್ಲಿ ಶಬ್ದ ಜಾಸ್ತಿ ಇದೆ, ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಹೇಳಿ.';
    case 'ml':
      return 'ക്ഷമിക്കണം, ഇവിടെ ശബ്ദം കൂടുതലാണ്, ദയവായി വീണ്ടും പറയൂ.';
    case 'gu':
      return 'માફ કરશો, અહીં અવાજ વધારે છે, કૃપા કરીને ફરીથી કહો.';
    case 'pa':
      return 'ਮਾਫ਼ ਕਰਨਾ, ਇੱਥੇ ਸ਼ੋਰ ਜ਼ਿਆਦਾ ਹੈ, ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਦੱਸੋ।';
    case 'or':
      return 'କ୍ଷମା କରିବେ, ଏଠାରେ ଶବ୍ଦ ବେଶୀ ଅଛି, ଦୟାକରି ପୁଣି କୁହନ୍ତୁ।';
    case 'as':
      return 'ক্ষমা কৰিব, ইয়াত শব্দ বেছি আছে, অনুগ্ৰহ কৰি আকৌ কওক।';
    case 'ur':
      return 'معاف کیجیے، یہاں شور زیادہ ہے، براہِ کرم دوبارہ کہیے۔';
    default:
      return "Sorry, it's noisy here, please say that again.";
  }
}

// ---------------------------------------------------------------------------
// 7. Confirm When Unsure or Key Detail (Name, ID Number, PIN, Place)
// ---------------------------------------------------------------------------

export type VoiceConfirmKind = 'id_number' | 'pin_code' | 'name' | 'place' | 'unsure_transcript';

export interface VoiceDetailToConfirm {
  kind: VoiceConfirmKind;
  /** Human-readable detail label in English, e.g. "ration card number", "PIN code", "name", "place". */
  label: string;
  /** Extracted value to repeat back, e.g. "TN-33-0045812", "625001", "Murugan". */
  value: string;
  /** Original full transcript to replay once user says Yes. */
  originalTranscript: string;
  /** True if triggered due to unsure/borderline recognition confidence. */
  lowConfidence: boolean;
}

export interface ExtractConfirmParams {
  text: string;
  confidence?: number | null;
  noisyRoomMode?: boolean;
  /** Currently asked missing field label, if any (e.g. "Name", "Village / Ward", "PIN Code"). */
  currentlyAskedField?: string | null;
}

export const UNSURE_CONFIDENCE_CEILING = 0.78;
export const NOISY_ROOM_UNSURE_CEILING = 0.84;

const ID_LABEL_MAP: ReadonlyArray<{ regex: RegExp; label: string }> = [
  { regex: /ration\s*card|rashan\s*card|राशन\s*कार्ड|ரேஷன்\s*கார்டு|ಪಡಿತರ/i, label: 'ration card number' },
  { regex: /pension|पेंशन|ஓய்வூதிய|ಪಿಂಚಣಿ/i, label: 'pension ID' },
  { regex: /khasra|khata|survey|patta|खसरा|खाता|பட்டா|சர்வே/i, label: 'land survey number' },
  { regex: /aadhaar|aadhar|आधार|ஆதார்/i, label: 'Aadhaar number' },
  { regex: /account|passbook|खाता\s*संख्या|கணக்கு/i, label: 'account number' },
  { regex: /job\s*card|mgnrega|nrega|जॉब\s*कार्ड/i, label: 'job card number' },
  { regex: /mobile|phone|फोन|मोबाइल|மொபைல்/i, label: 'mobile number' },
  { regex: /fir|complaint\s*(?:no|number|id)|application\s*(?:no|number|id)/i, label: 'reference number' },
];

const ALPHANUMERIC_ID_REGEX =
  /\b([A-Z]{2,4}[-/]\d{2,4}(?:[-/]\d{3,10})?|[A-Z]{2,4}\d{5,12})\b/i;

const EXPLICIT_NUMERIC_ID_REGEX =
  /(?:ration\s*card|card|pension|account|application|reference|ref|job\s*card|survey|khasra|khata|patta|fir|mobile|phone|id)\s*(?:number|no\.?|id|#)?\s*(?:is|hai|:|-)?\s*([A-Z0-9][A-Z0-9-]{4,18})/i;

const PIN_CODE_REGEX =
  /(?:pin\s*code|pincode|postal\s*code|पिन\s*कोड|पिन|பின்\s*கோட்|பின்)?\s*[:\-]?\s*\b([1-9]\d{5})\b/i;

const NAME_INTRO_REGEX =
  /(?:my\s+name\s+is|i\s+am|this\s+is|mera\s+naam|mera\s+nam|मेरा\s+नाम|en\s+(?:peyar|peru|per)|என்\s+பெயர்|nanna\s+hesaru|ನನ್ನ\s+ಹೆಸರು|amar\s+naam|আমার\s+নাম|naa\s+peru|నా\s+పేరు|majhe\s+naav|माझे\s+नाव|ente\s+peru|എന്റെ\s+പേര്|maru\s+naam|મારું\s+નામ)\s+([A-Za-z\u0900-\u0DFF\u0600-\u06FF]+(?:\s+[A-Za-z\u0900-\u0DFF\u0600-\u06FF]+){0,2})/i;

const PLACE_INTRO_REGEX =
  /(?:village|gram|gramam|gaon|gaam|ward|taluk|taluka|tehsil|block|district|zila|jila|mavattam|jille|from|live\s+in|resident\s+of|गांव|गाँव|वार्ड|जिला|तालुका|கிராமம்|வட்டம்|மாவட்டம்)\s*(?:is|name|:|-)?\s*([A-Za-z\u0900-\u0DFF\u0600-\u06FF0-9]+(?:\s+[A-Za-z\u0900-\u0DFF\u0600-\u06FF0-9]+){0,2})/i;

function cleanExtractedDetail(raw: string): string {
  return raw
    .replace(/\b(and|but|from|in|of|is|hai|mein|me|se|ka|ki|ke|la|irunthu|please|sir|madam)\b.*$/i, '')
    .replace(/[.,!?;:।॥؟،]+$/g, '')
    .trim();
}

/**
 * Inspects a voice transcript for:
 *  - key details (ID/card number, PIN code, name, place), OR
 *  - borderline/unsure recognition confidence (< 0.78 normal, < 0.84 noisy room).
 * Returns null if no repeat-back confirmation is needed.
 */
export function extractVoiceDetailToConfirm(
  params: ExtractConfirmParams
): VoiceDetailToConfirm | null {
  const text = (params.text || '').trim();
  if (!text) return null;

  const unsureCeiling = params.noisyRoomMode
    ? NOISY_ROOM_UNSURE_CEILING
    : UNSURE_CONFIDENCE_CEILING;
  const isLowConf =
    typeof params.confidence === 'number' &&
    Number.isFinite(params.confidence) &&
    params.confidence > 0 &&
    params.confidence < unsureCeiling;

  // 1. Key detail: 6-digit Indian PIN code (check before generic ID when PIN is explicitly mentioned or asked)
  const pinMatch = text.match(PIN_CODE_REGEX);
  if (
    pinMatch?.[1] &&
    (/pin|postal|पिन|பின்|ಪಿನ್|పిన్|পিন/i.test(text) ||
      Boolean(params.currentlyAskedField && /pin/i.test(params.currentlyAskedField)) ||
      /^\s*[1-9]\d{5}\s*$/.test(text))
  ) {
    return {
      kind: 'pin_code',
      label: 'PIN code',
      value: pinMatch[1],
      originalTranscript: text,
      lowConfidence: isLowConf,
    };
  }

  // 2. Key detail: ID / Ration Card / Pension / Survey / Account / Mobile number
  const alphaIdMatch = text.match(ALPHANUMERIC_ID_REGEX);
  const explicitIdMatch = text.match(EXPLICIT_NUMERIC_ID_REGEX);
  const idCandidate = (alphaIdMatch?.[1] || explicitIdMatch?.[1] || '').trim();

  if (idCandidate && /\d{3,}/.test(idCandidate)) {
    let label = 'ID number';
    for (const entry of ID_LABEL_MAP) {
      if (entry.regex.test(text) || (params.currentlyAskedField && entry.regex.test(params.currentlyAskedField))) {
        label = entry.label;
        break;
      }
    }
    return {
      kind: 'id_number',
      label,
      value: idCandidate.toUpperCase(),
      originalTranscript: text,
      lowConfidence: isLowConf,
    };
  }

  // 3. Key detail: Name (either explicitly introduced or directly answering Name question)
  const nameMatch = text.match(NAME_INTRO_REGEX);
  if (nameMatch?.[1]) {
    const cleanedName = cleanExtractedDetail(nameMatch[1]);
    if (cleanedName.length >= 2) {
      return {
        kind: 'name',
        label: 'name',
        value: cleanedName,
        originalTranscript: text,
        lowConfidence: isLowConf,
      };
    }
  } else if (
    params.currentlyAskedField &&
    /\bname\b/i.test(params.currentlyAskedField) &&
    countWords(text) <= 4
  ) {
    const cleanedName = cleanExtractedDetail(text);
    if (cleanedName.length >= 2) {
      return {
        kind: 'name',
        label: 'name',
        value: cleanedName,
        originalTranscript: text,
        lowConfidence: isLowConf,
      };
    }
  }

  // 4. Key detail: Place (village / ward / taluk / district / location)
  const placeMatch = text.match(PLACE_INTRO_REGEX);
  if (placeMatch?.[1]) {
    const cleanedPlace = cleanExtractedDetail(placeMatch[1]);
    if (cleanedPlace.length >= 2 && !/^\d+$/.test(cleanedPlace)) {
      return {
        kind: 'place',
        label: 'place',
        value: cleanedPlace,
        originalTranscript: text,
        lowConfidence: isLowConf,
      };
    }
  } else if (
    params.currentlyAskedField &&
    /village|ward|taluk|block|tehsil|district|location|address/i.test(params.currentlyAskedField) &&
    countWords(text) <= 5
  ) {
    const cleanedPlace = cleanExtractedDetail(text);
    if (cleanedPlace.length >= 2) {
      return {
        kind: 'place',
        label: 'place',
        value: cleanedPlace,
        originalTranscript: text,
        lowConfidence: isLowConf,
      };
    }
  }

  // 5. Borderline/unsure confidence on any other voice transcript
  if (isLowConf) {
    return {
      kind: 'unsure_transcript',
      label: 'message',
      value: text,
      originalTranscript: text,
      lowConfidence: true,
    };
  }

  return null;
}

/**
 * Formats a clear, natural repeat-back confirmation question, e.g.:
 * "I heard ration card number TN-33-0045812, is that right?"
 */
export function buildVoiceConfirmPrompt(
  detail: VoiceDetailToConfirm,
  lang: LanguageCode
): string {
  if (detail.kind === 'unsure_transcript') {
    switch (lang) {
      case 'hi':
        return `मैंने सुना "${detail.value}", क्या यह सही है?`;
      case 'ta':
        return `நான் கேட்டது "${detail.value}", இது சரியா?`;
      case 'bn':
        return `আমি শুনেছি "${detail.value}", এটা কি ঠিক?`;
      case 'te':
        return `నేను విన్నది "${detail.value}", అది సరైనదేనా?`;
      case 'mr':
        return `मी ऐकले "${detail.value}", हे बरोबर आहे का?`;
      case 'kn':
        return `ನಾನು ಕೇಳಿಸಿಕೊಂಡಿದ್ದು "${detail.value}", ಇದು ಸರಿಯೇ?`;
      case 'ml':
        return `ഞാൻ കേട്ടത് "${detail.value}", ഇത് ശരിയാണോ?`;
      case 'gu':
        return `મેં સાંભળ્યું "${detail.value}", શું તે સાચું છે?`;
      case 'pa':
        return `ਮੈਂ ਸੁਣਿਆ "${detail.value}", ਕੀ ਇਹ ਸਹੀ ਹੈ?`;
      case 'or':
        return `ମୁଁ ଶୁଣିଲି "${detail.value}", ଏହା ଠିକ୍ କି?`;
      case 'as':
        return `মই শুনিলোঁ "${detail.value}", এইটো ঠিকেই নেকি?`;
      case 'ur':
        return `میں نے سنا "${detail.value}"، کیا یہ درست ہے؟`;
      default:
        return `I heard "${detail.value}", is that right?`;
    }
  }

  const labelAndValue = `${detail.label} ${detail.value}`;
  switch (lang) {
    case 'hi':
      return `मैंने ${labelAndValue} सुना, क्या यह सही है?`;
    case 'ta':
      return `நான் ${labelAndValue} என்று கேட்டேன், இது சரியா?`;
    case 'bn':
      return `আমি ${labelAndValue} শুনেছি, এটা কি ঠিক?`;
    case 'te':
      return `నేను ${labelAndValue} అని విన్నాను, అది సరైనదేనా?`;
    case 'mr':
      return `मी ${labelAndValue} ऐकले, हे बरोबर आहे का?`;
    case 'kn':
      return `ನಾನು ${labelAndValue} ಎಂದು ಕೇಳಿಸಿಕೊಂಡೆ, ಇದು ಸರಿಯೇ?`;
    case 'ml':
      return `ഞാൻ ${labelAndValue} എന്ന് കേട്ടു, ഇത് ശരിയാണോ?`;
    case 'gu':
      return `મેં ${labelAndValue} સાંભળ્યું, શું તે સાચું છે?`;
    case 'pa':
      return `ਮੈਂ ${labelAndValue} ਸੁਣਿਆ, ਕੀ ਇਹ ਸਹੀ ਹੈ?`;
    case 'or':
      return `ମୁଁ ${labelAndValue} ଶୁଣିଲି, ଏହା ଠିକ୍ କି?`;
    case 'as':
      return `মই ${labelAndValue} শুনিলোঁ, এইটো ঠিকেই নেকি?`;
    case 'ur':
      return `میں نے ${labelAndValue} سنا، کیا یہ درست ہے؟`;
    default:
      return `I heard ${labelAndValue}, is that right?`;
  }
}

export function getVoiceRetryDetailPrompt(
  detail: VoiceDetailToConfirm,
  lang: LanguageCode
): string {
  switch (lang) {
    case 'hi':
      return `ठीक है, कृपया सही ${detail.label} फिर से धीरे-धीरे बोलिए।`;
    case 'ta':
      return `சரி, தயவுசெய்து சரியான ${detail.label} விவரத்தை மீண்டும் மெதுவாக சொல்லுங்கள்.`;
    case 'bn':
      return `ঠিক আছে, অনুগ্রহ করে সঠিক ${detail.label} আবার ধীরে বলুন।`;
    case 'te':
      return `సరే, దయచేసి సరైన ${detail.label} మళ్ళీ నెమ్మదిగా చెప్పండి.`;
    case 'mr':
      return `ठीक आहे, कृपया बरोबर ${detail.label} पुन्हा हळू सांगा.`;
    case 'kn':
      return `ಸರಿ, ದಯವಿಟ್ಟು ಸರಿಯಾದ ${detail.label} ಮತ್ತೊಮ್ಮೆ ನಿಧಾನವಾಗಿ ಹೇಳಿ.`;
    case 'ml':
      return `ശരി, ദയവായി ശരിയായ ${detail.label} വീണ്ടും പതുക്കെ പറയൂ.`;
    case 'gu':
      return `બરાબર, કૃપા કરીને સાચો ${detail.label} ફરીથી ધીમે બોલો.`;
    case 'pa':
      return `ਠੀਕ ਹੈ, ਕਿਰਪਾ ਕਰਕੇ ਸਹੀ ${detail.label} ਦੁਬਾਰਾ ਹੌਲੀ ਬੋਲੋ।`;
    case 'or':
      return `ଠିକ୍ ଅଛି, ଦୟାକରି ସଠିକ୍ ${detail.label} ପୁଣି ଧୀରେ କୁହନ୍ତୁ।`;
    case 'as':
      return `ঠিক আছে, অনুগ্ৰহ কৰি শুদ্ধ ${detail.label} আকৌ লাহে লাহে কওক।`;
    case 'ur':
      return `ٹھیک ہے، براہِ کرم درست ${detail.label} دوبارہ آہستہ بولیے۔`;
    default:
      return `Okay, please say the correct ${detail.label} again slowly.`;
  }
}

// ---------------------------------------------------------------------------
// 8. Noisy Room Mode Suggestion & Labels
// ---------------------------------------------------------------------------

export const NOISY_ROOM_SUGGESTION_THRESHOLD = 3;

export function getNoisyRoomSuggestionPrompt(lang: LanguageCode): string {
  switch (lang) {
    case 'hi':
      return 'यहाँ शोर ज़्यादा है, Noisy room मोड चालू करें और बोलते समय बटन दबाकर रखें।';
    case 'ta':
      return 'இங்கே சத்தம் அதிகமாக உள்ளது, Noisy room பயன்முறையை இயக்கி பேசும்போது பொத்தானை அழுத்திப் பிடியுங்கள்.';
    case 'bn':
      return 'এখানে অনেক শব্দ হচ্ছে, Noisy room মোড চালু করুন এবং বলার সময় বোতাম চেপে ধরে রাখুন।';
    case 'te':
      return 'ఇక్కడ శబ్దం ఎక్కువగా ఉంది, Noisy room మోడ్ ఆన్ చేసి మాట్లాడేటప్పుడు బటన్ నొక్కి పట్టుకోండి.';
    case 'mr':
      return 'इथे आवाज जास्त आहे, Noisy room मोड चालू करा आणि बोलताना बटण दाबून ठेवा.';
    case 'kn':
      return 'ಇಲ್ಲಿ ಶಬ್ದ ಜಾಸ್ತಿ ಇದೆ, Noisy room ಮೋಡ್ ಆನ್ ಮಾಡಿ ಮತ್ತು ಮಾತನಾಡುವಾಗ ಬಟನ್ ಒತ್ತಿ ಹಿಡಿಯಿರಿ.';
    case 'ml':
      return 'ഇവിടെ ശബ്ദം കൂടുതലാണ്, Noisy room മോഡ് ഓൺ ചെയ്ത് സംസാരിക്കുമ്പോൾ ബട്ടൺ അമർത്തിപ്പിടിക്കൂ.';
    case 'gu':
      return 'અહીં અવાજ વધારે છે, Noisy room મોડ ચાલુ કરો અને બોલતી વખતે બટન દબાવી રાખો.';
    case 'pa':
      return 'ਇੱਥੇ ਸ਼ੋਰ ਜ਼ਿਆਦਾ ਹੈ, Noisy room ਮੋਡ ਚਾਲੂ ਕਰੋ ਅਤੇ ਬੋਲਦੇ ਸਮੇਂ ਬਟਨ ਦਬਾ ਕੇ ਰੱਖੋ।';
    case 'or':
      return 'ଏଠାରେ ଶବ୍ଦ ବେଶୀ ଅଛି, Noisy room ମୋଡ୍ ଅନ୍ କରନ୍ତୁ ଏବଂ କହିବା ସମୟରେ ବଟନ୍ ଦବାଇ ଧରନ୍ତୁ।';
    case 'as':
      return 'ইয়াত শব্দ বেছি আছে, Noisy room মোড অন কৰক আৰু কথা কোৱাৰ সময়ত বুটামটো টিপি ধৰি থাকক।';
    case 'ur':
      return 'یہاں شور زیادہ ہے، Noisy room موڈ آن کریں اور بولتے وقت بٹن دبا کر رکھیں۔';
    default:
      return "It's noisy, turn on Noisy room mode and hold the button while you speak.";
  }
}

export function getHoldToTalkLabel(lang: LanguageCode, isRecording: boolean): string {
  if (isRecording) {
    switch (lang) {
      case 'hi':
        return 'बोलते रहें… भेजने के लिए छोड़ें';
      case 'ta':
        return 'பேசிக்கொண்டே இருங்கள்… அனுப்ப விடுங்கள்';
      case 'bn':
        return 'বলতে থাকুন… পাঠাতে ছেড়ে দিন';
      case 'te':
        return 'మాట్లాడుతూ ఉండండి… పంపడానికి వదలండి';
      case 'mr':
        return 'बोलत रहा… पाठवण्यासाठी सोडा';
      case 'kn':
        return 'ಮಾತನಾಡುತ್ತಿರಿ… ಕಳುಹಿಸಲು ಬಿಡಿ';
      case 'ml':
        return 'സംസാരിച്ചുകൊണ്ടിരിക്കൂ… അയക്കാൻ വിടൂ';
      case 'gu':
        return 'બોલતા રહો… મોકલવા માટે છોડો';
      case 'pa':
        return 'ਬੋਲਦੇ ਰਹੋ… ਭੇਜਣ ਲਈ ਛੱਡੋ';
      case 'or':
        return 'କହିଚାଲନ୍ତୁ… ପଠାଇବାକୁ ଛାଡ଼ନ୍ତୁ';
      case 'as':
        return 'কৈ থাকক… পঠিয়াবলৈ এৰি দিয়ক';
      case 'ur':
        return 'بولتے رہیں… بھیجنے کے لیے چھوڑ دیں';
      default:
        return 'Speaking… release to send';
    }
  }
  switch (lang) {
    case 'hi':
      return 'बोलने के लिए दबाकर रखें';
    case 'ta':
      return 'பேச அழுத்திப் பிடியுங்கள்';
    case 'bn':
      return 'বলতে চেপে ধরে রাখুন';
    case 'te':
      return 'మాట్లాడటానికి నొక్కి పట్టుకోండి';
    case 'mr':
      return 'बोलण्यासाठी दाबून ठेवा';
    case 'kn':
      return 'ಮಾತನಾಡಲು ಒತ್ತಿ ಹಿಡಿಯಿರಿ';
    case 'ml':
      return 'സംസാരിക്കാൻ അമർത്തിപ്പിടിക്കൂ';
    case 'gu':
      return 'બોલવા માટે દબાવી રાખો';
    case 'pa':
      return 'ਬੋਲਣ ਲਈ ਦਬਾ ਕੇ ਰੱਖੋ';
    case 'or':
      return 'କହିବାକୁ ଦବାଇ ଧରନ୍ତୁ';
    case 'as':
      return 'কবলৈ টিপি ধৰি থাকক';
    case 'ur':
      return 'بولنے کے لیے دبا کر رکھیں';
    default:
      return 'Hold to speak, release to send';
  }
}
