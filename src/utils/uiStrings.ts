/**
 * Complete 13-language UI dictionary & browser preferred-language detector.
 * Every visible UI section (Header, Hero, ConversationPanel, CaseCard, LetterCard,
 * WhereToSubmitCard) reads from this single dictionary keyed by `currentLanguage`
 * so the whole page stays 100% synchronized.
 */

import {
  DOC_TYPE_LABELS,
  DocType,
  LANGUAGE_OPTIONS_BY_CODE,
  LanguageCode,
} from '../types';

export interface BrowserLanguageDetection {
  language: LanguageCode;
  /** True when navigator.languages matched one of our 13 supported languages. */
  matchedBrowserLanguage: boolean;
  /** True when defaulting to English with the rotating multilingual hero heading. */
  shouldRotateHero: boolean;
}

const SUPPORTED_LANGUAGE_SET: ReadonlySet<string> = new Set<LanguageCode>([
  'hi',
  'en',
  'ta',
  'bn',
  'te',
  'mr',
  'kn',
  'ml',
  'gu',
  'pa',
  'or',
  'as',
  'ur',
]);

/**
 * Reads `navigator.languages` (or a provided list in tests) in preference order.
 * - If one of our 13 languages is listed (e.g. "ta-IN", "kn-IN", "hi-IN"), returns it.
 * - Never uses IP/geolocation to guess a language.
 * - Otherwise falls back to English ('en') with the rotating hero heading enabled.
 */
export function detectBrowserPreferredLanguage(
  browserLanguages?: readonly string[] | null
): BrowserLanguageDetection {
  const candidates: string[] = [];

  if (Array.isArray(browserLanguages)) {
    candidates.push(...browserLanguages);
  } else if (typeof navigator !== 'undefined') {
    if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
      candidates.push(...navigator.languages);
    } else if (typeof navigator.language === 'string' && navigator.language) {
      candidates.push(navigator.language);
    }
  }

  for (const rawTag of candidates) {
    if (typeof rawTag !== 'string' || !rawTag.trim()) continue;
    const primary = rawTag.trim().toLowerCase().split(/[-_]/)[0];
    if (SUPPORTED_LANGUAGE_SET.has(primary)) {
      const lang = primary as LanguageCode;
      return {
        language: lang,
        matchedBrowserLanguage: true,
        // If browser prefers English only, still allow rotating multilingual hero until user picks/locks
        shouldRotateHero: lang === 'en',
      };
    }
  }

  return {
    language: 'en',
    matchedBrowserLanguage: false,
    shouldRotateHero: true,
  };
}

export const ROTATING_HERO_HEADINGS: ReadonlyArray<{
  text: string;
  lang: LanguageCode;
  rtl?: boolean;
}> = [
  { text: 'Bolo.', lang: 'en' },
  { text: 'बोलिए।', lang: 'hi' },
  { text: 'பேசுங்கள்.', lang: 'ta' },
  { text: 'ಮಾತನಾಡಿ.', lang: 'kn' },
  { text: 'বলুন।', lang: 'bn' },
  { text: 'చెప్పండి.', lang: 'te' },
  { text: 'बोला.', lang: 'mr' },
  { text: 'പറയൂ.', lang: 'ml' },
  { text: 'બોલો.', lang: 'gu' },
  { text: 'ਬੋਲੋ।', lang: 'pa' },
  { text: 'କୁହନ୍ତୁ।', lang: 'or' },
  { text: 'কওক।', lang: 'as' },
  { text: 'بولیے۔', lang: 'ur', rtl: true },
];

export interface UiStrings {
  // Header
  tagline: string;
  demo: string;
  replayDemo: string;
  myApplications: string;
  startNewPetition: string;
  settings: string;
  installArzi: string;

  // Hero
  heroEyebrow: string;
  heroHeading: string;
  heroTagline: string;
  heroDescription: string;
  heroStartSpeaking: string;
  heroWatchDemo: string;
  heroTrust1: string;
  heroTrust2: string;
  heroTrust3: string;

  // Conversation panel
  speakIn: string;
  saralMode: string;
  stopVoice: string;
  moreLanguages: string;
  emptyGreeting: string;
  emptyHint: string;
  emptyDemoHintPrefix: string;
  emptyDemoHintSuffix: string;
  citizenLabel: string;
  arziLabel: string;
  sending: string;
  writing: string;
  retry: string;
  readyToListen: string;
  handsFree: string;
  noisyRoom: string;
  pausedPrompt: string;
  listeningWake: string;
  wisprLabel: string;
  wisprPlaceholder: string;
  wisprHint: string;
  tapToChange: string;
  unlockLanguageAria: string;
  switchedToastTemplate: (nativeName: string) => string;

  // Case file card
  caseFileTitle: string;
  newPetition: string;
  toLabel: string;
  waitingForDetails: string;
  stampReady: string;
  stampDraft: string;
  emptyFieldsHint: string;
  stillNeeded: string;
  namesSpellRight: string;
  underTheHood: string;
  viewAllPetitionTypes: string;
  docTypes: Record<DocType, string>;

  // Letter card
  formalApplicationTitle: string;
  offlineEnglishNote: string;
  offlineTemplateBadge: string;
  subtitleEdit: string;
  subtitleEditSaral: string;
  subtitleView: string;
  paperView: string;
  editText: string;
  letterLanguageLabel: string;
  otherLanguages: string;
  updatingLetterLang: string;
  selectedLabel: string;
  highlightHint: string;
  tapToApplyFix: string;
  fixSelectedByVoice: string;
  refiningEdit: string;
  writingYourLetter: string;
  draftingSubtext: string;
  emptyLetterTitle: string;
  emptyLetterBody: string;
  readItToMe: string;
  downloadPdf: string;
  preparingPdf: string;
  shareWhatsApp: string;
  copyText: string;
  copied: string;

  // Where to submit card
  whereToSubmitTitle: string;
  whereToSubmitSubtitle: string;
  readThisToMe: string;
  officeToSubmitTo: string;
  throughLabel: string;
  addressedAsLabel: string;
  whereToFindIt: string;
  whatToCarry: string;
  fileOnline: string;
  checklistTitle: string;
  checklistVoiceHint: string;
}

const EN_STRINGS: UiStrings = {
  tagline: "Speak it. We'll write it.",
  demo: 'Demo',
  replayDemo: 'Replay Demo',
  myApplications: 'My applications',
  startNewPetition: 'Start new petition',
  settings: 'Settings',
  installArzi: 'Install Arzi',

  heroEyebrow: 'Voice-First Civic Petition Writer · India',
  heroHeading: 'Speak.',
  heroTagline: "Speak it. We'll write it.",
  heroDescription:
    'Speak your pension, ration card, land, or RTI problem out loud in any Indian language. Arzi asks only for missing details by voice, writes a formal letter to the right office, and reads it back before you sign.',
  heroStartSpeaking: 'Start speaking',
  heroWatchDemo: 'Watch the demo',
  heroTrust1: 'Any Indian language',
  heroTrust2: 'Reads it back before you sign',
  heroTrust3: 'Never invents facts',

  speakIn: 'Speak in',
  saralMode: 'Saral mode',
  stopVoice: 'Stop voice',
  moreLanguages: 'More languages',
  emptyGreeting: 'Hello! Tell me your problem in your own words',
  emptyHint:
    'Tap the big red button below and explain your problem in your own words. No typing needed.',
  emptyDemoHintPrefix: 'Or tap',
  emptyDemoHintSuffix: 'above to watch a sample pension petition.',
  citizenLabel: 'You',
  arziLabel: 'Arzi',
  sending: 'Sending…',
  writing: 'Writing…',
  retry: 'Retry',
  readyToListen: 'Ready to listen',
  handsFree: 'Hands-free',
  noisyRoom: 'Noisy room',
  pausedPrompt: "Paused, say 'Arzi' or tap to continue",
  listeningWake: "Listening for 'Arzi'…",
  wisprLabel: 'Speak with Wispr Flow, or type',
  wisprPlaceholder: 'Hold your Wispr Flow shortcut and speak, or type here…',
  wisprHint:
    'Have Wispr Flow installed? Hold your Flow shortcut and speak — it writes clean text here.',
  tapToChange: 'tap to change',
  unlockLanguageAria: 'Language locked — tap to unlock auto-detect',
  switchedToastTemplate: (nativeName) =>
    `Switched to ${nativeName} · tap to change`,

  caseFileTitle: 'Case File',
  newPetition: 'New Petition',
  toLabel: 'To:',
  waitingForDetails: 'Waiting for problem details…',
  stampReady: 'READY TO SIGN',
  stampDraft: 'DRAFT',
  emptyFieldsHint:
    'Details you speak (your name, village/ward, district, ID, and problem) will appear here automatically.',
  stillNeeded: 'Still needed',
  namesSpellRight: 'Words Arzi knows:',
  underTheHood: 'Under the hood',
  viewAllPetitionTypes: 'View all petition types',
  docTypes: { ...DOC_TYPE_LABELS },

  formalApplicationTitle: 'Formal Application',
  offlineEnglishNote: 'Offline: letter in English',
  offlineTemplateBadge: 'Built from offline template',
  subtitleEdit:
    'Editable — type or dictate directly, or highlight words to fix by voice',
  subtitleEditSaral: 'Editable — tap words to fix by voice or edit below',
  subtitleView:
    'Select any words or tap a [highlighted] item to fix it by voice',
  paperView: 'Paper view',
  editText: 'Edit text',
  letterLanguageLabel: 'Letter language:',
  otherLanguages: 'Other languages',
  updatingLetterLang: 'Updating letter language…',
  selectedLabel: 'Selected:',
  highlightHint:
    'Highlight text or tap a [placeholder] below to change it by voice.',
  tapToApplyFix: 'Tap to apply spoken fix',
  fixSelectedByVoice: 'Fix selected text by voice',
  refiningEdit: 'Applied your spoken fix — polishing formal phrasing…',
  writingYourLetter: 'Writing your letter…',
  draftingSubtext:
    'Checking your details and drafting your formal application…',
  emptyLetterTitle: 'Your formal letter will appear here',
  emptyLetterBody:
    'Speak your problem on the left (or tap Demo). Arzi will format the official petition, read it back, and let you fix any part by voice.',
  readItToMe: 'Read it to me',
  downloadPdf: 'Download PDF',
  preparingPdf: 'Preparing PDF…',
  shareWhatsApp: 'Share on WhatsApp',
  copyText: 'Copy text',
  copied: 'Copied',

  whereToSubmitTitle: 'Where to submit',
  whereToSubmitSubtitle: 'Next steps after your letter is ready',
  readThisToMe: 'Read this to me',
  officeToSubmitTo: 'Office to submit to',
  throughLabel: 'Through:',
  addressedAsLabel: 'Addressed as:',
  whereToFindIt: 'Where to find it',
  whatToCarry: 'What to carry',
  fileOnline: 'File online?',
  checklistTitle: 'Submission Checklist',
  checklistVoiceHint: 'Say "done" to tick the next step by voice',
};

const HI_STRINGS: UiStrings = {
  tagline: 'बोलिए, अर्ज़ी हम लिखेंगे।',
  demo: 'डेमो',
  replayDemo: 'डेमो फिर से देखें',
  myApplications: 'मेरी अर्ज़ियाँ',
  startNewPetition: 'नई अर्ज़ी शुरू करें',
  settings: 'सेटिंग्स',
  installArzi: 'अर्ज़ी इंस्टॉल करें',

  heroEyebrow: 'आवाज़ से सरकारी अर्ज़ी लिखें · भारत',
  heroHeading: 'बोलिए।',
  heroTagline: 'बोलिए, अर्ज़ी हम लिखेंगे।',
  heroDescription:
    'पेंशन, राशन कार्ड, ज़मीन या RTI की अपनी समस्या अपनी भाषा में बोलें। अर्ज़ी केवल ज़रूरी जानकारी पूछकर सही दफ़्तर के लिए औपचारिक पत्र लिखती है और दस्तख़त से पहले पढ़कर सुनाती है।',
  heroStartSpeaking: 'बोलना शुरू करें',
  heroWatchDemo: 'डेमो देखें',
  heroTrust1: 'कोई भी भारतीय भाषा',
  heroTrust2: 'दस्तख़त से पहले पढ़कर सुनाए',
  heroTrust3: 'अपने मन से कुछ नहीं जोड़ती',

  speakIn: 'भाषा चुनें',
  saralMode: 'सरल मोड',
  stopVoice: 'आवाज़ रोकें',
  moreLanguages: 'और भाषाएँ',
  emptyGreeting: 'नमस्ते! अपनी समस्या अपने शब्दों में बोलकर बताएं',
  emptyHint:
    'नीचे लाल बटन दबाएँ और अपनी समस्या बोलकर बताएँ। टाइप करने की ज़रूरत नहीं है।',
  emptyDemoHintPrefix: 'या ऊपर',
  emptyDemoHintSuffix: 'दबाकर पेंशन अर्ज़ी का नमूना देखें।',
  citizenLabel: 'आप',
  arziLabel: 'अर्ज़ी',
  sending: 'भेजा जा रहा है…',
  writing: 'लिखा जा रहा है…',
  retry: 'फिर से कोशिश करें',
  readyToListen: 'सुनने के लिए तैयार',
  handsFree: 'हैंड्स-फ़्री',
  noisyRoom: 'शोर वाला कमरा',
  pausedPrompt: "रुका हुआ है, 'अर्ज़ी' बोलें या टैप करें",
  listeningWake: "'अर्ज़ी' सुन रहा है…",
  wisprLabel: 'बोलें या यहाँ लिखें',
  wisprPlaceholder: 'यहाँ बोलें या टाइप करें…',
  wisprHint: 'आप यहाँ सीधे बोलकर या टाइप करके भी अपनी बात लिख सकते हैं।',
  tapToChange: 'बदलने के लिए टैप करें',
  unlockLanguageAria: 'भाषा लॉक है — ऑटो-डिटेक्ट खोलने के लिए टैप करें',
  switchedToastTemplate: (nativeName) =>
    `${nativeName} में बदल गया · बदलने के लिए टैप करें`,

  caseFileTitle: 'अर्ज़ी विवरण',
  newPetition: 'नई अर्ज़ी',
  toLabel: 'सेवा में:',
  waitingForDetails: 'समस्या के विवरण का इंतज़ार है…',
  stampReady: 'दस्तख़त के लिए तैयार',
  stampDraft: 'मसौदा',
  emptyFieldsHint:
    'आप जो जानकारी बोलेंगे (नाम, गाँव/वार्ड, ज़िला, नंबर और समस्या), वह यहाँ अपने आप जुड़ जाएगी।',
  stillNeeded: 'अभी चाहिए',
  namesSpellRight: 'अर्ज़ी ये शब्द जानती है:',
  underTheHood: 'विस्तृत जानकारी',
  viewAllPetitionTypes: 'सभी अर्ज़ी प्रकार देखें',
  docTypes: {
    rti_application: 'सूचना का अधिकार (RTI) आवेदन',
    public_grievance: 'जन शिकायत',
    pension_complaint: 'पेंशन शिकायत',
    ration_card_request: 'राशन कार्ड आवेदन',
    land_record_correction: 'ज़मीन रिकॉर्ड सुधार',
    police_complaint: 'पुलिस शिकायत',
    consumer_complaint: 'उपभोक्ता शिकायत',
    bank_complaint: 'बैंक शिकायत',
    scholarship_appeal: 'छात्रवृत्ति अपील',
    wage_complaint: 'मजदूरी शिकायत',
    health_service_complaint: 'स्वास्थ्य सेवा शिकायत',
    other_application: 'नागरिक आवेदन',
  },

  formalApplicationTitle: 'औपचारिक अर्ज़ी',
  offlineEnglishNote: 'ऑफ़लाइन: पत्र अंग्रेज़ी में',
  offlineTemplateBadge: 'ऑफ़लाइन टेम्पलेट से तैयार',
  subtitleEdit: 'संपादित करें — सीधे लिखें या किसी शब्द को चुनकर बोलकर बदलें',
  subtitleEditSaral: 'संपादित करें — शब्द चुनकर बोलकर बदलें या नीचे सुधारें',
  subtitleView: 'बोलकर बदलने के लिए कोई भी शब्द या [कोष्ठक] चुनें',
  paperView: 'पत्र दृश्य',
  editText: 'पाठ बदलें',
  letterLanguageLabel: 'पत्र की भाषा:',
  otherLanguages: 'अन्य भाषाएँ',
  updatingLetterLang: 'पत्र की भाषा बदली जा रही है…',
  selectedLabel: 'चुना गया:',
  highlightHint: 'बोलकर बदलने के लिए नीचे कोई शब्द या [कोष्ठक] चुनें।',
  tapToApplyFix: 'बोला गया सुधार लागू करें',
  fixSelectedByVoice: 'चुना गया हिस्सा बोलकर बदलें',
  refiningEdit: 'आपका सुधार लागू हो गया — भाषा सँवारी जा रही है…',
  writingYourLetter: 'आपका पत्र लिखा जा रहा है…',
  draftingSubtext: 'आपके विवरण की जाँच कर औपचारिक अर्ज़ी तैयार की जा रही है…',
  emptyLetterTitle: 'आपका औपचारिक पत्र यहाँ दिखेगा',
  emptyLetterBody:
    'बाईं ओर अपनी समस्या बोलें (या डेमो देखें)। अर्ज़ी सही प्रारूप में पत्र लिखेगी और पढ़कर सुनाएगी।',
  readItToMe: 'मुझे पढ़कर सुनाएँ',
  downloadPdf: 'PDF डाउनलोड करें',
  preparingPdf: 'PDF बन रही है…',
  shareWhatsApp: 'WhatsApp पर भेजें',
  copyText: 'टेक्स्ट कॉपी करें',
  copied: 'कॉपी हो गया',

  whereToSubmitTitle: 'कहाँ जमा करें',
  whereToSubmitSubtitle: 'पत्र तैयार होने के बाद अगले कदम',
  readThisToMe: 'इसे पढ़कर सुनाएँ',
  officeToSubmitTo: 'किस दफ़्तर में जमा करें',
  throughLabel: 'द्वारा:',
  addressedAsLabel: 'पता:',
  whereToFindIt: 'यह दफ़्तर कहाँ मिलेगा',
  whatToCarry: 'साथ क्या ले जाएँ',
  fileOnline: 'ऑनलाइन जमा करें?',
  checklistTitle: 'जमा करने की सूची',
  checklistVoiceHint: 'अगले चरण पर टिक लगाने के लिए "हो गया" बोलें',
};

const TA_STRINGS: UiStrings = {
  tagline: 'நீங்கள் சொல்லுங்கள், மனுவை நாங்கள் எழுதுகிறோம்.',
  demo: 'டெமோ',
  replayDemo: 'மீண்டும் பார்க்க',
  myApplications: 'என் மனுக்கள்',
  startNewPetition: 'புதிய மனு தொடங்கு',
  settings: 'அமைப்புகள்',
  installArzi: 'Arzi நிறுவு',

  heroEyebrow: 'குரல் வழி அரசு மனு எழுதி · இந்தியா',
  heroHeading: 'பேசுங்கள்.',
  heroTagline: 'நீங்கள் சொல்லுங்கள், மனுவை நாங்கள் எழுதுகிறோம்.',
  heroDescription:
    'ஓய்வூதியம், ரேஷன் கார்டு, நிலம் அல்லது RTI பிரச்சனையை உங்கள் மொழியில் பேசுங்கள். தேவையான விவரங்களை மட்டும் கேட்டு சரியான அதிகாரிக்கு முறைப்படி மனு எழுதி வாசித்துக் காட்டும்.',
  heroStartSpeaking: 'பேசத் தொடங்குங்கள்',
  heroWatchDemo: 'டெமோ பார்க்க',
  heroTrust1: 'எந்த இந்திய மொழியிலும்',
  heroTrust2: 'கையெழுத்திடும் முன் வாசித்துக் காட்டும்',
  heroTrust3: 'கூடுதல் தகவல்களைச் சேர்க்காது',

  speakIn: 'பேசும் மொழி',
  saralMode: 'எளிய முறை',
  stopVoice: 'குரலை நிறுத்து',
  moreLanguages: 'மேலும் மொழிகள்',
  emptyGreeting: 'வணக்கம்! உங்கள் பிரச்சனையை உங்கள் வார்த்தைகளில் சொல்லுங்கள்',
  emptyHint:
    'கீழே உள்ள சிவப்பு பொத்தானை அழுத்தி உங்கள் பிரச்சனையைப் பேசுங்கள். தட்டச்சு செய்யத் தேவையில்லை.',
  emptyDemoHintPrefix: 'அல்லது மேலே உள்ள',
  emptyDemoHintSuffix: 'பொத்தானை அழுத்தி மாதிரி மனுவைப் பார்க்கவும்.',
  citizenLabel: 'நீங்கள்',
  arziLabel: 'அர்ஸி',
  sending: 'அனுப்புகிறது…',
  writing: 'எழுதுகிறது…',
  retry: 'மீண்டும் முயற்சி',
  readyToListen: 'கேட்கத் தயார்',
  handsFree: 'கைகள் இன்றி',
  noisyRoom: 'சத்தமான அறை',
  pausedPrompt: "நிறுத்தப்பட்டது, 'Arzi' என சொல்லவும் அல்லது தட்டவும்",
  listeningWake: "'Arzi' கேட்கிறது…",
  wisprLabel: 'பேசுங்கள் அல்லது இங்கே எழுதுங்கள்',
  wisprPlaceholder: 'இங்கே பேசுங்கள் அல்லது தட்டச்சு செய்யுங்கள்…',
  wisprHint: 'நேரடியாகப் பேசியோ தட்டச்சு செய்தோ உங்கள் விவரத்தைச் சொல்லலாம்.',
  tapToChange: 'மாற்ற தட்டவும்',
  unlockLanguageAria: 'மொழி பூட்டப்பட்டுள்ளது — திறக்க தட்டவும்',
  switchedToastTemplate: (nativeName) =>
    `${nativeName} மொழிக்கு மாற்றப்பட்டது · மாற்ற தட்டவும்`,

  caseFileTitle: 'மனு விவரம்',
  newPetition: 'புதிய மனு',
  toLabel: 'பெறுநர்:',
  waitingForDetails: 'பிரச்சனை விவரங்களுக்காக காத்திருக்கிறது…',
  stampReady: 'கையெழுத்திடத் தயார்',
  stampDraft: 'வரைவு',
  emptyFieldsHint:
    'நீங்கள் கூறும் விவரங்கள் (பெயர், கிராமம்/வார்டு, மாவட்டம், எண், பிரச்சனை) இங்கே தானாகத் தோன்றும்.',
  stillNeeded: 'இன்னும் தேவை',
  namesSpellRight: 'அர்ஸி அறிந்த சொற்கள்:',
  underTheHood: 'கூடுதல் விவரங்கள்',
  viewAllPetitionTypes: 'அனைத்து மனு வகைகளும்',
  docTypes: {
    rti_application: 'தகவல் அறியும் உரிமை (RTI) மனு',
    public_grievance: 'பொது குறை தீர்ப்பு மனு',
    pension_complaint: 'ஓய்வூதியப் புகார்',
    ration_card_request: 'ரேஷன் கார்டு கோரிக்கை',
    land_record_correction: 'நில ஆவணத் திருத்தம்',
    police_complaint: 'காவல் புகார்',
    consumer_complaint: 'நுகர்வோர் புகார்',
    bank_complaint: 'வங்கிப் புகார்',
    scholarship_appeal: 'கல்வி உதவித்தொகை மேல்முறையீடு',
    wage_complaint: 'கூலிப் புகார்',
    health_service_complaint: 'சுகாதார சேவை புகார்',
    other_application: 'குடிமக்கள் மனு',
  },

  formalApplicationTitle: 'அதிகாரப்பூர்வ மனு',
  offlineEnglishNote: 'ஆஃப்லைன்: மனு ஆங்கிலத்தில்',
  offlineTemplateBadge: 'ஆஃப்லைன் மாதிரியில் தயார்',
  subtitleEdit: 'திருத்தலாம் — கீழே திருத்தவும் அல்லது வார்த்தையைத் தேர்ந்து பேசவும்',
  subtitleEditSaral: 'திருத்தலாம் — வார்த்தையைத் தட்டி குரலில் மாற்றவும்',
  subtitleView: 'குரலில் மாற்ற எந்த வார்த்தையையும் அல்லது [அடைப்பு] பகுதியையும் தட்டவும்',
  paperView: 'கடிதக் காட்சி',
  editText: 'உரையைத் திருத்து',
  letterLanguageLabel: 'கடித மொழி:',
  otherLanguages: 'பிற மொழிகள்',
  updatingLetterLang: 'கடித மொழி மாற்றப்படுகிறது…',
  selectedLabel: 'தேர்ந்தெடுத்தது:',
  highlightHint: 'குரலில் மாற்ற கீழே உள்ள உரையை அல்லது [பகுதியை] தேர்ந்தெடுக்கவும்.',
  tapToApplyFix: 'சொன்ன திருத்தத்தைச் சேர்',
  fixSelectedByVoice: 'தேர்ந்தெடுத்ததை குரலில் மாற்று',
  refiningEdit: 'உங்கள் திருத்தம் சேர்க்கப்பட்டது — வடிவமைக்கப்படுகிறது…',
  writingYourLetter: 'உங்கள் மனு எழுதப்படுகிறது…',
  draftingSubtext: 'உங்கள் விவரங்களைச் சரிபார்த்து மனு தயாரிக்கப்படுகிறது…',
  emptyLetterTitle: 'உங்கள் அதிகாரப்பூர்வ மனு இங்கே தோன்றும்',
  emptyLetterBody:
    'இடதுபுறம் உங்கள் பிரச்சனையைப் பேசுங்கள் (அல்லது டெமோ பார்க்கவும்). Arzi மனுவை எழுதி வாசித்துக் காட்டும்.',
  readItToMe: 'எனக்கு வாசித்துக் காட்டு',
  downloadPdf: 'PDF பதிவிறக்கு',
  preparingPdf: 'PDF தயாராகிறது…',
  shareWhatsApp: 'WhatsApp-இல் பகிர்',
  copyText: 'உரையை நகலெடு',
  copied: 'நகலெடுக்கப்பட்டது',

  whereToSubmitTitle: 'எங்கே சமர்ப்பிக்க வேண்டும்',
  whereToSubmitSubtitle: 'மனு தயாரான பிறகு அடுத்த படிகள்',
  readThisToMe: 'இதை வாசித்துக் காட்டு',
  officeToSubmitTo: 'சமர்ப்பிக்க வேண்டிய அலுவலகம்',
  throughLabel: 'வழியாக:',
  addressedAsLabel: 'முகவரி:',
  whereToFindIt: 'எங்கே உள்ளது',
  whatToCarry: 'என்ன எடுத்துச் செல்ல வேண்டும்',
  fileOnline: 'ஆன்லைனில் சமர்ப்பிக்கலாமா?',
  checklistTitle: 'சமர்ப்பிப்பு பட்டியல்',
  checklistVoiceHint: 'அடுத்த படியை குறிக்க "முடிந்தது" எனச் சொல்லுங்கள்',
};

const KN_STRINGS: UiStrings = {
  tagline: 'ನೀವು ಹೇಳಿ, ಅರ್ಜಿಯನ್ನು ನಾವು ಬರೆಯುತ್ತೇವೆ.',
  demo: 'ಡೆಮೋ',
  replayDemo: 'ಮತ್ತೆ ನೋಡಿ',
  myApplications: 'ನನ್ನ ಅರ್ಜಿಗಳು',
  startNewPetition: 'ಹೊಸ ಅರ್ಜಿ ಪ್ರಾರಂಭಿಸಿ',
  settings: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
  installArzi: 'Arzi ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ',

  heroEyebrow: 'ಧ್ವನಿ ಆಧಾರಿತ ಸರ್ಕಾರಿ ಅರ್ಜಿ ಬರಹಗಾರ · ಭಾರತ',
  heroHeading: 'ಮಾತನಾಡಿ.',
  heroTagline: 'ನೀವು ಹೇಳಿ, ಅರ್ಜಿಯನ್ನು ನಾವು ಬರೆಯುತ್ತೇವೆ.',
  heroDescription:
    'ಪಿಂಚಣಿ, ರೇಷನ್ ಕಾರ್ಡ್, ಭೂಮಿ ಅಥವಾ RTI ಸಮಸ್ಯೆಯನ್ನು ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಹೇಳಿ. Arzi ಅಗತ್ಯ ವಿವರಗಳನ್ನು ಮಾತ್ರ ಕೇಳಿ ಸರಿಯಾದ ಕಚೇರಿಗೆ ಅರ್ಜಿ ಬರೆದು ಸಹಿ ಹಾಕುವ ಮೊದಲು ಓದಿ ಹೇಳುತ್ತದೆ.',
  heroStartSpeaking: 'ಮಾತನಾಡಲು ಪ್ರಾರಂಭಿಸಿ',
  heroWatchDemo: 'ಡೆಮೋ ನೋಡಿ',
  heroTrust1: 'ಯಾವುದೇ ಭಾರತೀಯ ಭಾಷೆ',
  heroTrust2: 'ಸಹಿ ಹಾಕುವ ಮೊದಲು ಓದಿ ಹೇಳುತ್ತದೆ',
  heroTrust3: 'ಹೆಚ್ಚುವರಿ ಮಾಹಿತಿ ಸೇರಿಸುವುದಿಲ್ಲ',

  speakIn: 'ಮಾತನಾಡುವ ಭಾಷೆ',
  saralMode: 'ಸರಳ ಮೋಡ್',
  stopVoice: 'ಧ್ವನಿ ನಿಲ್ಲಿಸಿ',
  moreLanguages: 'ಇನ್ನಷ್ಟು ಭಾಷೆಗಳು',
  emptyGreeting: 'ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ನಿಮ್ಮ ಮಾತಿನಲ್ಲಿ ಹೇಳಿ',
  emptyHint:
    'ಕೆಳಗಿನ ಕೆಂಪು ಬಟನ್ ಒತ್ತಿ ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ಹೇಳಿ. ಟೈಪ್ ಮಾಡುವ ಅಗತ್ಯವಿಲ್ಲ.',
  emptyDemoHintPrefix: 'ಅಥವಾ ಮೇಲಿನ',
  emptyDemoHintSuffix: 'ಒತ್ತಿ ಮಾದರಿ ಪಿಂಚಣಿ ಅರ್ಜಿಯನ್ನು ನೋಡಿ.',
  citizenLabel: 'ನೀವು',
  arziLabel: 'ಅರ್ಜಿ',
  sending: 'ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ…',
  writing: 'ಬರೆಯಲಾಗುತ್ತಿದೆ…',
  retry: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
  readyToListen: 'ಕೇಳಲು ಸಿದ್ಧ',
  handsFree: 'ಹ್ಯಾಂಡ್ಸ್-ಫ್ರೀ',
  noisyRoom: 'ಗದ್ದಲದ ಕೊಠಡಿ',
  pausedPrompt: "ವಿರಾಮವಾಗಿದೆ, 'Arzi' ಎಂದು ಹೇಳಿ ಅಥವಾ ಟ್ಯಾಪ್ ಮಾಡಿ",
  listeningWake: "'Arzi' ಕೇಳುತ್ತಿದೆ…",
  wisprLabel: 'ಮಾತನಾಡಿ ಅಥವಾ ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ',
  wisprPlaceholder: 'ಇಲ್ಲಿ ಮಾತನಾಡಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ…',
  wisprHint: 'ನೀವು ನೇರವಾಗಿ ಮಾತನಾಡಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ ವಿವರ ನೀಡಬಹುದು.',
  tapToChange: 'ಬದಲಿಸಲು ಟ್ಯಾಪ್ ಮಾಡಿ',
  unlockLanguageAria: 'ಭಾಷೆ ಲಾಕ್ ಆಗಿದೆ — ಅನ್‌ಲಾಕ್ ಮಾಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ',
  switchedToastTemplate: (nativeName) =>
    `${nativeName} ಭಾಷೆಗೆ ಬದಲಾಯಿಸಲಾಗಿದೆ · ಬದಲಿಸಲು ಟ್ಯಾಪ್ ಮಾಡಿ`,

  caseFileTitle: 'ಅರ್ಜಿ ವಿವರ',
  newPetition: 'ಹೊಸ ಅರ್ಜಿ',
  toLabel: 'ಗೆ:',
  waitingForDetails: 'ಸಮಸ್ಯೆಯ ವಿವರಗಳಿಗಾಗಿ ಕಾಯಲಾಗುತ್ತಿದೆ…',
  stampReady: 'ಸಹಿಗೆ ಸಿದ್ಧ',
  stampDraft: 'ಕರಡು',
  emptyFieldsHint:
    'ನೀವು ಹೇಳುವ ವಿವರಗಳು (ಹೆಸರು, ಗ್ರಾಮ/ವಾರ್ಡ್, ಜಿಲ್ಲೆ, ಸಂಖ್ಯೆ ಮತ್ತು ಸಮಸ್ಯೆ) ಇಲ್ಲಿ ತಾನಾಗಿಯೇ ಕಾಣಿಸುತ್ತವೆ.',
  stillNeeded: 'ಇನ್ನೂ ಬೇಕಾಗಿದೆ',
  namesSpellRight: 'ಅರ್ಜಿ ತಿಳಿದಿರುವ ಪದಗಳು:',
  underTheHood: 'ಹೆಚ್ಚಿನ ವಿವರ',
  viewAllPetitionTypes: 'ಎಲ್ಲಾ ಅರ್ಜಿ ಪ್ರಕಾರಗಳು',
  docTypes: {
    rti_application: 'ಮಾಹಿತಿ ಹಕ್ಕು (RTI) ಅರ್ಜಿ',
    public_grievance: 'ಸಾರ್ವಜನಿಕ ಕುಂದುಕೊರತೆ',
    pension_complaint: 'ಪಿಂಚಣಿ ದೂರು',
    ration_card_request: 'ರೇಷನ್ ಕಾರ್ಡ್ ಮನವಿ',
    land_record_correction: 'ಭೂ ದಾಖಲೆ ತಿದ್ದುಪಡಿ',
    police_complaint: 'ಪೊಲೀಸ್ ದೂರು',
    consumer_complaint: 'ಗ್ರಾಹಕ ದೂರು',
    bank_complaint: 'ಬ್ಯಾಂಕ್ ದೂರು',
    scholarship_appeal: 'ವಿದ್ಯಾರ್ಥಿವೇತನ ಮನವಿ',
    wage_complaint: 'ವೇತನ ದೂರು',
    health_service_complaint: 'ಆರೋಗ್ಯ ಸೇವೆ ದೂರು',
    other_application: 'ನಾಗರಿಕ ಅರ್ಜಿ',
  },

  formalApplicationTitle: 'ಅಧಿಕೃತ ಅರ್ಜಿ',
  offlineEnglishNote: 'ಆಫ್‌ಲೈನ್: ಪತ್ರ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ',
  offlineTemplateBadge: 'ಆಫ್‌ಲೈನ್ ಮಾದರಿಯಿಂದ ತಯಾರು',
  subtitleEdit: 'ತಿದ್ದುಪಡಿ — ಕೆಳಗೆ ಬರೆಯಿರಿ ಅಥವಾ ಪದ ಆಯ್ಕೆ ಮಾಡಿ ಧ್ವನಿಯಿಂದ ಬದಲಿಸಿ',
  subtitleEditSaral: 'ತಿದ್ದುಪಡಿ — ಪದ ಟ್ಯಾಪ್ ಮಾಡಿ ಧ್ವನಿಯಿಂದ ಬದಲಿಸಿ',
  subtitleView: 'ಧ್ವನಿಯಿಂದ ಬದಲಿಸಲು ಯಾವುದೇ ಪದ ಅಥವಾ [ಖಾಲಿ] ಭಾಗವನ್ನು ಟ್ಯಾಪ್ ಮಾಡಿ',
  paperView: 'ಪತ್ರ ನೋಟ',
  editText: 'ಪಠ್ಯ ತಿದ್ದುಪಡಿ',
  letterLanguageLabel: 'ಪತ್ರದ ಭಾಷೆ:',
  otherLanguages: 'ಇತರ ಭಾಷೆಗಳು',
  updatingLetterLang: 'ಪತ್ರದ ಭಾಷೆ ಬದಲಾಗುತ್ತಿದೆ…',
  selectedLabel: 'ಆಯ್ಕೆ ಮಾಡಿದ್ದು:',
  highlightHint: 'ಧ್ವನಿಯಿಂದ ಬದಲಿಸಲು ಕೆಳಗಿನ ಪಠ್ಯ ಅಥವಾ [ಖಾಲಿ] ಭಾಗವನ್ನು ಆಯ್ಕೆ ಮಾಡಿ.',
  tapToApplyFix: 'ಹೇಳಿದ ತಿದ್ದುಪಡಿ ಸೇರಿಸಿ',
  fixSelectedByVoice: 'ಆಯ್ಕೆ ಮಾಡಿದ್ದನ್ನು ಧ್ವನಿಯಿಂದ ಸರಿಪಡಿಸಿ',
  refiningEdit: 'ತಿದ್ದುಪಡಿ ಸೇರಿಸಲಾಗಿದೆ — ಪತ್ರ ಸರಿಪಡಿಸಲಾಗುತ್ತಿದೆ…',
  writingYourLetter: 'ನಿಮ್ಮ ಪತ್ರ ಬರೆಯಲಾಗುತ್ತಿದೆ…',
  draftingSubtext: 'ನಿಮ್ಮ ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಅಧಿಕೃತ ಅರ್ಜಿ ಸಿದ್ಧಪಡಿಸಲಾಗುತ್ತಿದೆ…',
  emptyLetterTitle: 'ನಿಮ್ಮ ಅಧಿಕೃತ ಪತ್ರ ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ',
  emptyLetterBody:
    'ಎಡಭಾಗದಲ್ಲಿ ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ಹೇಳಿ (ಅಥವಾ ಡೆಮೋ ನೋಡಿ). Arzi ಅರ್ಜಿ ಬರೆದು ಓದಿ ಹೇಳುತ್ತದೆ.',
  readItToMe: 'ನನಗೆ ಓದಿ ಹೇಳಿ',
  downloadPdf: 'PDF ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ',
  preparingPdf: 'PDF ಸಿದ್ಧವಾಗುತ್ತಿದೆ…',
  shareWhatsApp: 'WhatsApp ನಲ್ಲಿ ಹಂಚಿ',
  copyText: 'ಪಠ್ಯ ನಕಲಿಸಿ',
  copied: 'ನಕಲಿಸಲಾಗಿದೆ',

  whereToSubmitTitle: 'ಎಲ್ಲಿ ಸಲ್ಲಿಸಬೇಕು',
  whereToSubmitSubtitle: 'ಪತ್ರ ಸಿದ್ಧವಾದ ನಂತರದ ಮುಂದಿನ ಹಂತಗಳು',
  readThisToMe: 'ಇದನ್ನು ಓದಿ ಹೇಳಿ',
  officeToSubmitTo: 'ಸಲ್ಲಿಸಬೇಕಾದ ಕಚೇರಿ',
  throughLabel: 'ಮೂಲಕ:',
  addressedAsLabel: 'ವಿಳಾಸ:',
  whereToFindIt: 'ಎಲ್ಲಿ ಇರುತ್ತದೆ',
  whatToCarry: 'ಏನು ತೆಗೆದುಕೊಂಡು ಹೋಗಬೇಕು',
  fileOnline: 'ಆನ್‌ಲೈನ್‌ನಲ್ಲಿ ಸಲ್ಲಿಸಬಹುದೇ?',
  checklistTitle: 'ಸಲ್ಲಿಕೆ ಪಟ್ಟಿ',
  checklistVoiceHint: 'ಮುಂದಿನ ಹಂತ ಗುರುತಿಸಲು "ಆಯಿತು" ಎಂದು ಹೇಳಿ',
};

const TE_STRINGS: UiStrings = {
  tagline: 'మీరు చెప్పండి, దరఖాస్తు మేము రాస్తాము.',
  demo: 'డెమో',
  replayDemo: 'మళ్ళీ చూడండి',
  myApplications: 'నా దరఖాస్తులు',
  startNewPetition: 'కొత్త దరఖాస్తు ప్రారంభించు',
  settings: 'సెట్టింగులు',
  installArzi: 'Arzi ఇన్‌స్టాల్ చేయండి',

  heroEyebrow: 'వాయిస్ ప్రభుత్వ దరఖాస్తు రచయిత · భారతదేశం',
  heroHeading: 'చెప్పండి.',
  heroTagline: 'మీరు చెప్పండి, దరఖాస్తు మేము రాస్తాము.',
  heroDescription:
    'పెన్షన్, రేషన్ కార్డ్, భూమి లేదా RTI సమస్యను మీ భాషలో చెప్పండి. Arzi అవసరమైన వివరాలు మాత్రమే అడిగి సరైన అధికారికి దరఖాస్తు రాసి చదివి వినిపిస్తుంది.',
  heroStartSpeaking: 'మాట్లాడటం ప్రారంభించండి',
  heroWatchDemo: 'డెమో చూడండి',
  heroTrust1: 'ఏ భారతీయ భాషలోనైనా',
  heroTrust2: 'సంతకం ముందు చదివి వినిపిస్తుంది',
  heroTrust3: 'అదనపు విషయాలు చేర్చదు',

  speakIn: 'మాట్లాడే భాష',
  saralMode: 'సరళ మోడ్',
  stopVoice: 'వాయిస్ ఆపు',
  moreLanguages: 'మరిన్ని భాషలు',
  emptyGreeting: 'నమస్కారం! మీ సమస్యను మీ మాటల్లో చెప్పండి',
  emptyHint:
    'క్రింది ఎరుపు బటన్ నొక్కి మీ సమస్యను చెప్పండి. టైప్ చేయనవసరం లేదు.',
  emptyDemoHintPrefix: 'లేదా పైన ఉన్న',
  emptyDemoHintSuffix: 'నొక్కి నమూనా పెన్షన్ దరఖాస్తు చూడండి.',
  citizenLabel: 'మీరు',
  arziLabel: 'అర్జీ',
  sending: 'పంపుతోంది…',
  writing: 'రాస్తోంది…',
  retry: 'మళ్ళీ ప్రయత్నించండి',
  readyToListen: 'వినడానికి సిద్ధం',
  handsFree: 'హ్యాండ్స్-ఫ్రీ',
  noisyRoom: 'శబ్దం ఉన్న గది',
  pausedPrompt: "ఆగింది, 'Arzi' అని చెప్పండి లేదా ట్యాప్ చేయండి",
  listeningWake: "'Arzi' కోసం వింటోంది…",
  wisprLabel: 'మాట్లాడండి లేదా ఇక్కడ టైప్ చేయండి',
  wisprPlaceholder: 'ఇక్కడ మాట్లాడండి లేదా టైప్ చేయండి…',
  wisprHint: 'మీరు నేరుగా మాట్లాడి లేదా టైప్ చేసి మీ వివరాలను పంపవచ్చు.',
  tapToChange: 'మార్చడానికి ట్యాప్ చేయండి',
  unlockLanguageAria: 'భాష లాక్ అయింది — అన్‌లాక్ చేయడానికి ట్యాప్ చేయండి',
  switchedToastTemplate: (nativeName) =>
    `${nativeName} భాషకు మార్చబడింది · మార్చడానికి ట్యాప్ చేయండి`,

  caseFileTitle: 'దరఖాస్తు వివరాలు',
  newPetition: 'కొత్త దరఖాస్తు',
  toLabel: 'కు:',
  waitingForDetails: 'సమస్య వివరాల కోసం వేచి ఉంది…',
  stampReady: 'సంతకానికి సిద్ధం',
  stampDraft: 'ముసాయిదా',
  emptyFieldsHint:
    'మీరు చెప్పే వివరాలు (పేరు, గ్రామం/వార్డు, జిల్లా, నంబర్, సమస్య) ఇక్కడ కనిపిస్తాయి.',
  stillNeeded: 'ఇంకా కావాలి',
  namesSpellRight: 'అర్జీకి తెలిసిన పదాలు:',
  underTheHood: 'అదనపు వివరాలు',
  viewAllPetitionTypes: 'అన్ని దరఖాస్తు రకాలు',
  docTypes: {
    rti_application: 'సమాచార హక్కు (RTI) దరఖాస్తు',
    public_grievance: 'ప్రజా ఫిర్యాదు',
    pension_complaint: 'పెన్షన్ ఫిర్యాదు',
    ration_card_request: 'రేషన్ కార్డ్ అభ్యర్థన',
    land_record_correction: 'భూ రికార్డు సవరణ',
    police_complaint: 'పోలీస్ ఫిర్యాదు',
    consumer_complaint: 'వినియోగదారు ఫిర్యాదు',
    bank_complaint: 'బ్యాంక్ ఫిర్యాదు',
    scholarship_appeal: 'స్కాలర్‌షిప్ అప్పీల్',
    wage_complaint: 'వేతన ఫిర్యాదు',
    health_service_complaint: 'ఆరోగ్య సేవా ఫిర్యాదు',
    other_application: 'పౌర దరఖాస్తు',
  },

  formalApplicationTitle: 'అధికారిక దరఖాస్తు',
  offlineEnglishNote: 'ఆఫ్‌లైన్: లేఖ ఇంగ్లీష్‌లో',
  offlineTemplateBadge: 'ఆఫ్‌లైన్ నమూనా నుండి తయారీ',
  subtitleEdit: 'సవరించవచ్చు — క్రింద మార్చండి లేదా పదాన్ని ఎంచుకుని మాట్లాడండి',
  subtitleEditSaral: 'సవరించవచ్చు — పదాన్ని ట్యాప్ చేసి వాయిస్‌తో మార్చండి',
  subtitleView: 'వాయిస్‌తో మార్చడానికి ఏదైనా పదం లేదా [ఖాళీ] పై ట్యాప్ చేయండి',
  paperView: 'లేఖ వీక్షణ',
  editText: 'టెక్స్ట్ మార్చు',
  letterLanguageLabel: 'లేఖ భాష:',
  otherLanguages: 'ఇతర భాషలు',
  updatingLetterLang: 'లేఖ భాష మారుతోంది…',
  selectedLabel: 'ఎంచుకున్నది:',
  highlightHint: 'వాయిస్‌తో మార్చడానికి క్రింద టెక్స్ట్ లేదా [ఖాళీ] ఎంచుకోండి.',
  tapToApplyFix: 'చెప్పిన మార్పు వర్తింపజేయి',
  fixSelectedByVoice: 'ఎంచుకున్నదాన్ని వాయిస్‌తో మార్చు',
  refiningEdit: 'మార్పు చేర్చబడింది — భాష సవరిస్తోంది…',
  writingYourLetter: 'మీ లేఖ రాస్తోంది…',
  draftingSubtext: 'మీ వివరాలను తనిఖీ చేసి అధికారిక దరఖాస్తు రూపొందిస్తోంది…',
  emptyLetterTitle: 'మీ అధికారిక లేఖ ఇక్కడ కనిపిస్తుంది',
  emptyLetterBody:
    'ఎడమవైపు మీ సమస్యను చెప్పండి (లేదా డెమో చూడండి). Arzi దరఖాస్తు రాసి చదివి వినిపిస్తుంది.',
  readItToMe: 'నాకు చదివి వినిపించు',
  downloadPdf: 'PDF డౌన్‌లోడ్',
  preparingPdf: 'PDF తయారవుతోంది…',
  shareWhatsApp: 'WhatsApp లో పంపు',
  copyText: 'టెక్స్ట్ కాపీ',
  copied: 'కాపీ అయింది',

  whereToSubmitTitle: 'ఎక్కడ సమర్పించాలి',
  whereToSubmitSubtitle: 'లేఖ సిద్ధమైన తర్వాత తదుపరి దశలు',
  readThisToMe: 'ఇది చదివి వినిపించు',
  officeToSubmitTo: 'సమర్పించాల్సిన కార్యాలయం',
  throughLabel: 'ద్వారా:',
  addressedAsLabel: 'చిరునామా:',
  whereToFindIt: 'ఎక్కడ ఉంటుంది',
  whatToCarry: 'ఏమి తీసుకెళ్ళాలి',
  fileOnline: 'ఆన్‌లైన్‌లో సమర్పించవచ్చా?',
  checklistTitle: 'సమర్పణ జాబితా',
  checklistVoiceHint: 'తదుపరి దశను టిక్ చేయడానికి "అయింది" అని చెప్పండి',
};

const BN_STRINGS: UiStrings = {
  tagline: 'আপনি বলুন, আবেদন আমরা লিখে দেব।',
  demo: 'ডেমো',
  replayDemo: 'আবার দেখুন',
  myApplications: 'আমার আবেদন',
  startNewPetition: 'নতুন আবেদন শুরু করুন',
  settings: 'সেটিংস',
  installArzi: 'Arzi ইনস্টল করুন',

  heroEyebrow: 'ভয়েস সরকারি আবেদন লেখক · ভারত',
  heroHeading: 'বলুন।',
  heroTagline: 'আপনি বলুন, আবেদন আমরা লিখে দেব।',
  heroDescription:
    'পেনশন, রেশন কার্ড, জমি বা RTI সমস্যা আপনার ভাষায় বলুন। Arzi শুধু প্রয়োজনীয় তথ্য জেনে সঠিক অফিসে আনুষ্ঠানিক চিঠি লিখে পড়ে শোনাবে।',
  heroStartSpeaking: 'বলা শুরু করুন',
  heroWatchDemo: 'ডেমো দেখুন',
  heroTrust1: 'যেকোনো ভারতীয় ভাষা',
  heroTrust2: 'সই করার আগে পড়ে শোনায়',
  heroTrust3: 'নিজে থেকে কিছু যোগ করে না',

  speakIn: 'ভাষা বেছে নিন',
  saralMode: 'সহজ মোড',
  stopVoice: 'ভয়েস থামান',
  moreLanguages: 'আরও ভাষা',
  emptyGreeting: 'নমস্কার! আপনার সমস্যার কথা নিজের ভাষায় বলুন',
  emptyHint:
    'নিচের লাল বোতামে ট্যাপ করে আপনার সমস্যা বলুন। টাইপ করার দরকার নেই।',
  emptyDemoHintPrefix: 'অথবা উপরের',
  emptyDemoHintSuffix: 'ট্যাপ করে নমুনা পেনশন আবেদন দেখুন।',
  citizenLabel: 'আপনি',
  arziLabel: 'আর্জি',
  sending: 'পাঠানো হচ্ছে…',
  writing: 'লেখা হচ্ছে…',
  retry: 'আবার চেষ্টা করুন',
  readyToListen: 'শোনার জন্য প্রস্তুত',
  handsFree: 'হ্যান্ডস-ফ্রি',
  noisyRoom: 'কোলাহলপূর্ণ ঘর',
  pausedPrompt: "বিরতি, 'Arzi' বলুন বা ট্যাপ করুন",
  listeningWake: "'Arzi' শুনছে…",
  wisprLabel: 'বলুন অথবা এখানে লিখুন',
  wisprPlaceholder: 'এখানে বলুন অথবা টাইপ করুন…',
  wisprHint: 'সরাসরি বলে বা টাইপ করে আপনার সমস্যার কথা লিখতে পারেন।',
  tapToChange: 'বদলাতে ট্যাপ করুন',
  unlockLanguageAria: 'ভাষা লক আছে — আনলক করতে ট্যাপ করুন',
  switchedToastTemplate: (nativeName) =>
    `${nativeName} ভাষায় বদলেছে · বদলাতে ট্যাপ করুন`,

  caseFileTitle: 'আবেদনের বিবরণ',
  newPetition: 'নতুন আবেদন',
  toLabel: 'প্রতি:',
  waitingForDetails: 'সমস্যার বিবরণের অপেক্ষায়…',
  stampReady: 'সইয়ের জন্য প্রস্তুত',
  stampDraft: 'খসড়া',
  emptyFieldsHint:
    'আপনি যে তথ্য বলবেন (নাম, গ্রাম/ওয়ার্ড, জেলা, নম্বর ও সমস্যা), তা এখানে দেখা যাবে।',
  stillNeeded: 'আরও প্রয়োজন',
  namesSpellRight: 'আর্জি যে শব্দগুলো জানে:',
  underTheHood: 'বিস্তারিত তথ্য',
  viewAllPetitionTypes: 'সব আবেদনের ধরন দেখুন',
  docTypes: {
    rti_application: 'তথ্যের অধিকার (RTI) আবেদন',
    public_grievance: 'জনঅভিযোগ',
    pension_complaint: 'পেনশন অভিযোগ',
    ration_card_request: 'রেশন কার্ড আবেদন',
    land_record_correction: 'জমির রেকর্ড সংশোধন',
    police_complaint: 'পুলিশ অভিযোগ',
    consumer_complaint: 'ভোক্তা অভিযোগ',
    bank_complaint: 'ব্যাংক অভিযোগ',
    scholarship_appeal: 'বৃত্তি আবেদন',
    wage_complaint: 'মজুরি অভিযোগ',
    health_service_complaint: 'স্বাস্থ্যসেবা অভিযোগ',
    other_application: 'নাগরিক আবেদন',
  },

  formalApplicationTitle: 'আনুষ্ঠানিক আবেদন',
  offlineEnglishNote: 'অফলাইন: চিঠি ইংরেজিতে',
  offlineTemplateBadge: 'অফলাইন টেমপ্লেটে তৈরি',
  subtitleEdit: 'সম্পাদনাযোগ্য — নিচে লিখুন বা শব্দ বেছে বলে বদলান',
  subtitleEditSaral: 'সম্পাদনাযোগ্য — শব্দে ট্যাপ করে বলে বদলান',
  subtitleView: 'বলে বদলাতে যেকোনো শব্দ বা [খালি অংশ] ট্যাপ করুন',
  paperView: 'চিঠি দেখুন',
  editText: 'লেখা বদলান',
  letterLanguageLabel: 'চিঠির ভাষা:',
  otherLanguages: 'অন্যান্য ভাষা',
  updatingLetterLang: 'চিঠির ভাষা বদলানো হচ্ছে…',
  selectedLabel: 'নির্বাচিত:',
  highlightHint: 'বলে বদলাতে নিচের লেখা বা [খালি অংশ] নির্বাচন করুন।',
  tapToApplyFix: 'বলা পরিবর্তন যোগ করুন',
  fixSelectedByVoice: 'নির্বাচিত অংশ বলে ঠিক করুন',
  refiningEdit: 'পরিবর্তন যোগ হয়েছে — ভাষা সাজানো হচ্ছে…',
  writingYourLetter: 'আপনার চিঠি লেখা হচ্ছে…',
  draftingSubtext: 'তথ্য যাচাই করে আনুষ্ঠানিক আবেদন তৈরি হচ্ছে…',
  emptyLetterTitle: 'আপনার আনুষ্ঠানিক চিঠি এখানে দেখা যাবে',
  emptyLetterBody:
    'বাঁদিকে আপনার সমস্যা বলুন (বা ডেমো দেখুন)। Arzi চিঠি লিখে পড়ে শোনাবে।',
  readItToMe: 'আমাকে পড়ে শোনান',
  downloadPdf: 'PDF ডাউনলোড',
  preparingPdf: 'PDF তৈরি হচ্ছে…',
  shareWhatsApp: 'WhatsApp-এ পাঠান',
  copyText: 'লেখা কপি করুন',
  copied: 'কপি হয়েছে',

  whereToSubmitTitle: 'কোথায় জমা দেবেন',
  whereToSubmitSubtitle: 'চিঠি তৈরি হওয়ার পরের ধাপ',
  readThisToMe: 'এটি পড়ে শোনান',
  officeToSubmitTo: 'কোন অফিসে জমা দেবেন',
  throughLabel: 'মাধ্যম:',
  addressedAsLabel: 'ঠিকানা:',
  whereToFindIt: 'কোথায় পাবেন',
  whatToCarry: 'সাথে কী নিয়ে যাবেন',
  fileOnline: 'অনলাইনে জমা দেবেন?',
  checklistTitle: 'জমা দেওয়ার তালিকা',
  checklistVoiceHint: 'পরের ধাপে টিক দিতে "হয়ে গেছে" বলুন',
};

const MR_STRINGS: UiStrings = {
  tagline: 'तुम्ही बोला, अर्ज आम्ही लिहितो.',
  demo: 'डेमो',
  replayDemo: 'पुन्हा पहा',
  myApplications: 'माझे अर्ज',
  startNewPetition: 'नवीन अर्ज सुरू करा',
  settings: 'सेटिंग्ज',
  installArzi: 'Arzi इन्स्टॉल करा',

  heroEyebrow: 'आवाजाने सरकारी अर्ज लिहा · भारत',
  heroHeading: 'बोला.',
  heroTagline: 'तुम्ही बोला, अर्ज आम्ही लिहितो.',
  heroDescription:
    'पेन्शन, रेशन कार्ड, जमीन किंवा RTI अडचण तुमच्या भाषेत सांगा. Arzi फक्त आवश्यक माहिती विचारून योग्य कार्यालयासाठी औपचारिक अर्ज लिहिते आणि सहीपूर्वी वाचून दाखवते.',
  heroStartSpeaking: 'बोलणे सुरू करा',
  heroWatchDemo: 'डेमो पहा',
  heroTrust1: 'कोणतीही भारतीय भाषा',
  heroTrust2: 'सहीपूर्वी वाचून दाखवते',
  heroTrust3: 'खोटी माहिती जोडत नाही',

  speakIn: 'भाषा निवडा',
  saralMode: 'सोपा मोड',
  stopVoice: 'आवाज थांबवा',
  moreLanguages: 'अधिक भाषा',
  emptyGreeting: 'नमस्कार! तुमची अडचण तुमच्या शब्दांत बोलून सांगा',
  emptyHint: 'खालील लाल बटण दाबा आणि तुमची समस्या सांगा. टाइप करण्याची गरज नाही.',
  emptyDemoHintPrefix: 'किंवा वरील',
  emptyDemoHintSuffix: 'दाबून नमुना पेन्शन अर्ज पहा.',
  citizenLabel: 'तुम्ही',
  arziLabel: 'अर्जी',
  sending: 'पाठवत आहे…',
  writing: 'लिहित आहे…',
  retry: 'पुन्हा प्रयत्न करा',
  readyToListen: 'ऐकण्यासाठी तयार',
  handsFree: 'हँड्स-फ्री',
  noisyRoom: 'गोंगाटाची खोली',
  pausedPrompt: "थांबले आहे, 'Arzi' म्हणा किंवा टॅप करा",
  listeningWake: "'Arzi' ऐकत आहे…",
  wisprLabel: 'बोला किंवा येथे टाइप करा',
  wisprPlaceholder: 'येथे बोला किंवा टाइप करा…',
  wisprHint: 'तुम्ही थेट बोलून किंवा टाइप करून माहिती देऊ शकता.',
  tapToChange: 'बदलण्यासाठी टॅप करा',
  unlockLanguageAria: 'भाषा लॉक आहे — अनलॉक करण्यासाठी टॅप करा',
  switchedToastTemplate: (nativeName) =>
    `${nativeName} भाषेत बदलले · बदलण्यासाठी टॅप करा`,

  caseFileTitle: 'अर्ज तपशील',
  newPetition: 'नवीन अर्ज',
  toLabel: 'प्रति:',
  waitingForDetails: 'समस्येच्या तपशीलाची प्रतीक्षा आहे…',
  stampReady: 'सहीसाठी तयार',
  stampDraft: 'मसुदा',
  emptyFieldsHint:
    'तुम्ही सांगितलेली माहिती (नाव, गाव/प्रभाग, जिल्हा, क्रमांक व समस्या) येथे आपोआप दिसेल.',
  stillNeeded: 'अजून हवे',
  namesSpellRight: 'अर्जीला माहीत असलेले शब्द:',
  underTheHood: 'अधिक माहिती',
  viewAllPetitionTypes: 'सर्व अर्जाचे प्रकार पहा',
  docTypes: {
    rti_application: 'माहितीचा अधिकार (RTI) अर्ज',
    public_grievance: 'सार्वजनिक तक्रार',
    pension_complaint: 'पेन्शन तक्रार',
    ration_card_request: 'रेशन कार्ड विनंती',
    land_record_correction: 'जमीन नोंद दुरुस्ती',
    police_complaint: 'पोलीस तक्रार',
    consumer_complaint: 'ग्राहक तक्रार',
    bank_complaint: 'बँक तक्रार',
    scholarship_appeal: 'शिष्यवृत्ती अपील',
    wage_complaint: 'मजुरी तक्रार',
    health_service_complaint: 'आरोग्य सेवा तक्रार',
    other_application: 'नागरिक अर्ज',
  },

  formalApplicationTitle: 'औपचारिक अर्ज',
  offlineEnglishNote: 'ऑफलाइन: पत्र इंग्रजीत',
  offlineTemplateBadge: 'ऑफलाइन नमुन्यातून तयार',
  subtitleEdit: 'संपादनयोग्य — खाली बदला किंवा शब्द निवडून बोलून दुरुस्त करा',
  subtitleEditSaral: 'संपादनयोग्य — शब्द टॅप करून आवाजाने बदला',
  subtitleView: 'आवाजाने बदलण्यासाठी कोणताही शब्द किंवा [कंस] टॅप करा',
  paperView: 'पत्र दृश्य',
  editText: 'मजकूर बदला',
  letterLanguageLabel: 'पत्राची भाषा:',
  otherLanguages: 'इतर भाषा',
  updatingLetterLang: 'पत्राची भाषा बदलत आहे…',
  selectedLabel: 'निवडलेले:',
  highlightHint: 'आवाजाने बदलण्यासाठी खालील मजकूर किंवा [कंस] निवडा.',
  tapToApplyFix: 'सांगितलेला बदल लागू करा',
  fixSelectedByVoice: 'निवडलेला भाग आवाजाने बदला',
  refiningEdit: 'तुमचा बदल लागू झाला — भाषा सुधारत आहे…',
  writingYourLetter: 'तुमचा अर्ज लिहित आहे…',
  draftingSubtext: 'माहिती तपासून औपचारिक अर्ज तयार होत आहे…',
  emptyLetterTitle: 'तुमचा औपचारिक अर्ज येथे दिसेल',
  emptyLetterBody:
    'डावीकडे तुमची समस्या सांगा (किंवा डेमो पहा). Arzi अर्ज लिहून वाचून दाखवेल.',
  readItToMe: 'मला वाचून दाखवा',
  downloadPdf: 'PDF डाउनलोड करा',
  preparingPdf: 'PDF तयार होत आहे…',
  shareWhatsApp: 'WhatsApp वर पाठवा',
  copyText: 'मजकूर कॉपी करा',
  copied: 'कॉपी झाले',

  whereToSubmitTitle: 'कुठे सादर करावे',
  whereToSubmitSubtitle: 'अर्ज तयार झाल्यावर पुढील पायऱ्या',
  readThisToMe: 'हे वाचून दाखवा',
  officeToSubmitTo: 'सादर करण्याचे कार्यालय',
  throughLabel: 'मार्फत:',
  addressedAsLabel: 'पत्ता:',
  whereToFindIt: 'कुठे मिळेल',
  whatToCarry: 'सोबत काय न्यावे',
  fileOnline: 'ऑनलाइन सादर करायचे?',
  checklistTitle: 'सादर करण्याची यादी',
  checklistVoiceHint: 'पुढील पायरी टिक करण्यासाठी "झाले" म्हणा',
};

const ML_STRINGS: UiStrings = {
  tagline: 'നിങ്ങൾ പറയൂ, അപേക്ഷ ഞങ്ങൾ എഴുതാം.',
  demo: 'ഡെമോ',
  replayDemo: 'വീണ്ടും കാണുക',
  myApplications: 'എന്റെ അപേക്ഷകൾ',
  startNewPetition: 'പുതിയ അപേക്ഷ തുടങ്ങുക',
  settings: 'ക്രമീകരണങ്ങൾ',
  installArzi: 'Arzi ഇൻസ്റ്റാൾ ചെയ്യുക',

  heroEyebrow: 'വോയ്സ് സർക്കാർ അപേക്ഷാ സഹായി · ഇന്ത്യ',
  heroHeading: 'പറയൂ.',
  heroTagline: 'നിങ്ങൾ പറയൂ, അപേക്ഷ ഞങ്ങൾ എഴുതാം.',
  heroDescription:
    'പെൻഷൻ, റേഷൻ കാർഡ്, ഭൂമി അല്ലെങ്കിൽ RTI പ്രശ്നം നിങ്ങളുടെ ഭാഷയിൽ പറയൂ. Arzi ആവശ്യമായ വിവരങ്ങൾ മാത്രം ചോദിച്ച് ശരിയായ ഓഫീസിലേക്ക് അപേക്ഷ എഴുതി വായിച്ചുതരും.',
  heroStartSpeaking: 'സംസാരിച്ചു തുടങ്ങുക',
  heroWatchDemo: 'ഡെമോ കാണുക',
  heroTrust1: 'ഏത് ഇന്ത്യൻ ഭാഷയിലും',
  heroTrust2: 'ഒപ്പിടുന്നതിന് മുമ്പ് വായിച്ചുതരും',
  heroTrust3: 'ഇല്ലാത്ത വിവരങ്ങൾ ചേർക്കില്ല',

  speakIn: 'സംസാരിക്കുന്ന ഭാഷ',
  saralMode: 'ലളിത മോഡ്',
  stopVoice: 'ശബ്ദം നിർത്തുക',
  moreLanguages: 'കൂടുതൽ ഭാഷകൾ',
  emptyGreeting: 'നമസ്കാരം! നിങ്ങളുടെ പ്രശ്നം സ്വന്തം വാക്കുകളിൽ പറയൂ',
  emptyHint: 'താഴെയുള്ള ചുവന്ന ബട്ടൺ അമർത്തി പ്രശ്നം പറയൂ. ടൈപ്പ് ചെയ്യേണ്ടതില്ല.',
  emptyDemoHintPrefix: 'അല്ലെങ്കിൽ മുകളിലെ',
  emptyDemoHintSuffix: 'അമർത്തി മാതൃകാ അപേക്ഷ കാണുക.',
  citizenLabel: 'നിങ്ങൾ',
  arziLabel: 'അർസി',
  sending: 'അയക്കുന്നു…',
  writing: 'എഴുതുന്നു…',
  retry: 'വീണ്ടും ശ്രമിക്കുക',
  readyToListen: 'കേൾക്കാൻ തയ്യാർ',
  handsFree: 'ഹാൻഡ്സ്-ഫ്രീ',
  noisyRoom: 'ശബ്ദമുള്ള മുറി',
  pausedPrompt: "താൽക്കാലികമായി നിർത്തി, 'Arzi' പറയൂ അല്ലെങ്കിൽ ടാപ്പ് ചെയ്യൂ",
  listeningWake: "'Arzi' കേൾക്കുന്നു…",
  wisprLabel: 'സംസാരിക്കൂ അല്ലെങ്കിൽ ഇവിടെ ടൈപ്പ് ചെയ്യൂ',
  wisprPlaceholder: 'ഇവിടെ സംസാരിക്കൂ അല്ലെങ്കിൽ ടൈപ്പ് ചെയ്യൂ…',
  wisprHint: 'നിങ്ങൾക്ക് നേരിട്ട് സംസാരിച്ചോ ടൈപ്പ് ചെയ്തോ വിവരങ്ങൾ നൽകാം.',
  tapToChange: 'മാറ്റാൻ ടാപ്പ് ചെയ്യൂ',
  unlockLanguageAria: 'ഭാഷ ലോക്ക് ചെയ്തിരിക്കുന്നു — അൺലോക്ക് ചെയ്യാൻ ടാപ്പ് ചെയ്യൂ',
  switchedToastTemplate: (nativeName) =>
    `${nativeName} ഭാഷയിലേക്ക് മാറ്റി · മാറ്റാൻ ടാപ്പ് ചെയ്യൂ`,

  caseFileTitle: 'അപേക്ഷാ വിവരങ്ങൾ',
  newPetition: 'പുതിയ അപേക്ഷ',
  toLabel: 'സ്വീകർത്താവ്:',
  waitingForDetails: 'പ്രശ്ന വിവരങ്ങൾക്കായി കാത്തിരിക്കുന്നു…',
  stampReady: 'ഒപ്പിടാൻ തയ്യാർ',
  stampDraft: 'കരട്',
  emptyFieldsHint:
    'നിങ്ങൾ പറയുന്ന വിവരങ്ങൾ (പേര്, ഗ്രാമം/വാർഡ്, ജില്ല, നമ്പർ, പ്രശ്നം) ഇവിടെ കാണാം.',
  stillNeeded: 'ഇനിയും വേണം',
  namesSpellRight: 'അർസിക്ക് അറിയാവുന്ന വാക്കുകൾ:',
  underTheHood: 'കൂടുതൽ വിവരങ്ങൾ',
  viewAllPetitionTypes: 'എല്ലാ അപേക്ഷാ തരങ്ങളും',
  docTypes: { ...DOC_TYPE_LABELS },

  formalApplicationTitle: 'ഔദ്യോഗിക അപേക്ഷ',
  offlineEnglishNote: 'ഓഫ്‌ലൈൻ: കത്ത് ഇംഗ്ലീഷിൽ',
  offlineTemplateBadge: 'ഓഫ്‌ലൈൻ മാതൃകയിൽ തയ്യാറാക്കി',
  subtitleEdit: 'തിരുത്താം — താഴെ തിരുത്തുക അല്ലെങ്കിൽ വാക്ക് തിരഞ്ഞെടുത്ത് പറയൂ',
  subtitleEditSaral: 'തിരുത്താം — വാക്ക് ടാപ്പ് ചെയ്ത് ശബ്ദത്തിലൂടെ മാറ്റാം',
  subtitleView: 'ശബ്ദത്തിലൂടെ മാറ്റാൻ വാക്കോ [ഭാഗമോ] ടാപ്പ് ചെയ്യൂ',
  paperView: 'കത്ത് കാഴ്ച',
  editText: 'ടെക്സ്റ്റ് തിരുത്തുക',
  letterLanguageLabel: 'കത്തിന്റെ ഭാഷ:',
  otherLanguages: 'മറ്റ് ഭാഷകൾ',
  updatingLetterLang: 'കത്തിന്റെ ഭാഷ മാറ്റുന്നു…',
  selectedLabel: 'തിരഞ്ഞെടുത്തത്:',
  highlightHint: 'ശബ്ദത്തിലൂടെ മാറ്റാൻ താഴെയുള്ള വാക്കോ [ഭാഗമോ] തിരഞ്ഞെടുക്കുക.',
  tapToApplyFix: 'പറഞ്ഞ തിരുത്തൽ ചേർക്കുക',
  fixSelectedByVoice: 'തിരഞ്ഞെടുത്തത് ശബ്ദത്തിലൂടെ മാറ്റുക',
  refiningEdit: 'തിരുത്തൽ ചേർത്തു — ഭാഷ മെച്ചപ്പെടുത്തുന്നു…',
  writingYourLetter: 'നിങ്ങളുടെ കത്ത് എഴുതുന്നു…',
  draftingSubtext: 'വിവരങ്ങൾ പരിശോധിച്ച് ഔദ്യോഗിക അപേക്ഷ തയ്യാറാക്കുന്നു…',
  emptyLetterTitle: 'നിങ്ങളുടെ ഔദ്യോഗിക കത്ത് ഇവിടെ കാണാം',
  emptyLetterBody:
    'ഇടതുവശത്ത് പ്രശ്നം പറയൂ (അല്ലെങ്കിൽ ഡെമോ കാണുക). Arzi കത്ത് എഴുതി വായിച്ചുതരും.',
  readItToMe: 'എനിക്ക് വായിച്ചുതരൂ',
  downloadPdf: 'PDF ഡൗൺലോഡ്',
  preparingPdf: 'PDF തയ്യാറാക്കുന്നു…',
  shareWhatsApp: 'WhatsApp-ൽ പങ്കിടുക',
  copyText: 'ടെക്സ്റ്റ് കോപ്പി',
  copied: 'കോപ്പി ചെയ്തു',

  whereToSubmitTitle: 'എവിടെ സമർപ്പിക്കണം',
  whereToSubmitSubtitle: 'കത്ത് തയ്യാറായ ശേഷമുള്ള അടുത്ത ഘട്ടങ്ങൾ',
  readThisToMe: 'ഇത് വായിച്ചുതരൂ',
  officeToSubmitTo: 'സമർപ്പിക്കേണ്ട ഓഫീസ്',
  throughLabel: 'മുഖേന:',
  addressedAsLabel: 'വിലാസം:',
  whereToFindIt: 'എവിടെ കാണാം',
  whatToCarry: 'എന്തൊക്കെ കരുതണം',
  fileOnline: 'ഓൺലൈനായി സമർപ്പിക്കണോ?',
  checklistTitle: 'സമർപ്പണ പട്ടിക',
  checklistVoiceHint: 'അടുത്ത ഘട്ടം ടിക്ക് ചെയ്യാൻ "കഴിഞ്ഞു" എന്ന് പറയൂ',
};

const GU_STRINGS: UiStrings = {
  tagline: 'તમે બોલો, અરજી અમે લખીશું.',
  demo: 'ડેમો',
  replayDemo: 'ફરી જુઓ',
  myApplications: 'મારી અરજીઓ',
  startNewPetition: 'નવી અરજી શરૂ કરો',
  settings: 'સેટિંગ્સ',
  installArzi: 'Arzi ઇન્સ્ટોલ કરો',

  heroEyebrow: 'અવાજથી સરકારી અરજી લખો · ભારત',
  heroHeading: 'બોલો.',
  heroTagline: 'તમે બોલો, અરજી અમે લખીશું.',
  heroDescription:
    'પેન્શન, રેશન કાર્ડ, જમીન કે RTI ની સમસ્યા તમારી ભાષામાં બોલો. Arzi જરૂરી વિગતો પૂછી યોગ્ય કચેરી માટે અરજી લખી સંભળાવશે.',
  heroStartSpeaking: 'બોલવાનું શરૂ કરો',
  heroWatchDemo: 'ડેમો જુઓ',
  heroTrust1: 'કોઈપણ ભારતીય ભાષા',
  heroTrust2: 'સહી પહેલાં વાંચી સંભળાવે',
  heroTrust3: 'ખોટી વિગત ઉમેરતું નથી',

  speakIn: 'ભાષા પસંદ કરો',
  saralMode: 'સરળ મોડ',
  stopVoice: 'અવાજ બંધ કરો',
  moreLanguages: 'વધુ ભાષાઓ',
  emptyGreeting: 'નમસ્તે! તમારી સમસ્યા તમારા શબ્દોમાં બોલો',
  emptyHint: 'નીચેનું લાલ બટન દબાવો અને તમારી સમસ્યા કહો. ટાઇપ કરવાની જરૂર નથી.',
  emptyDemoHintPrefix: 'અથવા ઉપર',
  emptyDemoHintSuffix: 'દબાવી નમૂનાની પેન્શન અરજી જુઓ.',
  citizenLabel: 'તમે',
  arziLabel: 'અરજી',
  sending: 'મોકલાઈ રહ્યું છે…',
  writing: 'લખાઈ રહ્યું છે…',
  retry: 'ફરી પ્રયાસ કરો',
  readyToListen: 'સાંભળવા માટે તૈયાર',
  handsFree: 'હેન્ડ્સ-ફ્રી',
  noisyRoom: 'ઘોંઘાટવાળો રૂમ',
  pausedPrompt: "અટક્યું છે, 'Arzi' બોલો અથવા ટેપ કરો",
  listeningWake: "'Arzi' સાંભળી રહ્યું છે…",
  wisprLabel: 'બોલો અથવા અહીં ટાઇપ કરો',
  wisprPlaceholder: 'અહીં બોલો અથવા ટાઇપ કરો…',
  wisprHint: 'તમે સીધું બોલીને અથવા ટાઇપ કરીને વિગતો લખી શકો છો.',
  tapToChange: 'બદલવા ટેપ કરો',
  unlockLanguageAria: 'ભાષા લોક છે — અનલોક કરવા ટેપ કરો',
  switchedToastTemplate: (nativeName) =>
    `${nativeName} ભાષામાં બદલાયું · બદલવા ટેપ કરો`,

  caseFileTitle: 'અરજી વિગત',
  newPetition: 'નવી અરજી',
  toLabel: 'પ્રતિ:',
  waitingForDetails: 'સમસ્યાની વિગતોની રાહ જોવાઈ રહી છે…',
  stampReady: 'સહી માટે તૈયાર',
  stampDraft: 'મુસદ્દો',
  emptyFieldsHint:
    'તમે બોલેલી વિગતો (નામ, ગામ/વોર્ડ, જિલ્લો, નંબર અને સમસ્યા) અહીં આપમેળે દેખાશે.',
  stillNeeded: 'હજુ જરૂરી',
  namesSpellRight: 'અરજી જે શબ્દો જાણે છે:',
  underTheHood: 'વધુ માહિતી',
  viewAllPetitionTypes: 'બધા અરજી પ્રકારો જુઓ',
  docTypes: { ...DOC_TYPE_LABELS },

  formalApplicationTitle: 'ઔપચારિક અરજી',
  offlineEnglishNote: 'ઓફલાઇન: પત્ર અંગ્રેજીમાં',
  offlineTemplateBadge: 'ઓફલાઇન નમૂનામાંથી તૈયાર',
  subtitleEdit: 'ફેરફાર કરી શકાય — નીચે સુધારો અથવા શબ્દ પસંદ કરી બોલો',
  subtitleEditSaral: 'ફેરફાર કરી શકાય — શબ્દ ટેપ કરી અવાજથી બદલો',
  subtitleView: 'અવાજથી બદલવા કોઈપણ શબ્દ કે [કૌંસ] ટેપ કરો',
  paperView: 'પત્ર જુઓ',
  editText: 'લખાણ બદલો',
  letterLanguageLabel: 'પત્રની ભાષા:',
  otherLanguages: 'અન્ય ભાષાઓ',
  updatingLetterLang: 'પત્રની ભાષા બદલાઈ રહી છે…',
  selectedLabel: 'પસંદ કરેલ:',
  highlightHint: 'અવાજથી બદલવા નીચેનું લખાણ કે [કૌંસ] પસંદ કરો.',
  tapToApplyFix: 'બોલેલો સુધારો લાગુ કરો',
  fixSelectedByVoice: 'પસંદ કરેલ ભાગ અવાજથી સુધારો',
  refiningEdit: 'સુધારો લાગુ થયો — ભાષા સુધારાઈ રહી છે…',
  writingYourLetter: 'તમારો પત્ર લખાઈ રહ્યો છે…',
  draftingSubtext: 'તમારી વિગતો ચકાસી ઔપચારિક અરજી તૈયાર થઈ રહી છે…',
  emptyLetterTitle: 'તમારો ઔપચારિક પત્ર અહીં દેખાશે',
  emptyLetterBody:
    'ડાબી બાજુ તમારી સમસ્યા બોલો (અથવા ડેમો જુઓ). Arzi પત્ર લખી વાંચી સંભળાવશે.',
  readItToMe: 'મને વાંચી સંભળાવો',
  downloadPdf: 'PDF ડાઉનલોડ',
  preparingPdf: 'PDF બની રહી છે…',
  shareWhatsApp: 'WhatsApp પર મોકલો',
  copyText: 'લખાણ કોપી કરો',
  copied: 'કોપી થયું',

  whereToSubmitTitle: 'ક્યાં જમા કરાવવું',
  whereToSubmitSubtitle: 'પત્ર તૈયાર થયા પછીના પગલાં',
  readThisToMe: 'આ વાંચી સંભળાવો',
  officeToSubmitTo: 'જમા કરાવવાની કચેરી',
  throughLabel: 'મારફત:',
  addressedAsLabel: 'સરનામું:',
  whereToFindIt: 'ક્યાં મળશે',
  whatToCarry: 'સાથે શું લઈ જવું',
  fileOnline: 'ઓનલાઇન જમા કરવું?',
  checklistTitle: 'જમા કરવાની યાદી',
  checklistVoiceHint: 'આગલા પગલા પર ટિક કરવા "થઈ ગયું" બોલો',
};

const PA_STRINGS: UiStrings = {
  tagline: 'ਤੁਸੀਂ ਬੋਲੋ, ਅਰਜ਼ੀ ਅਸੀਂ ਲਿਖਾਂਗੇ।',
  demo: 'ਡੈਮੋ',
  replayDemo: 'ਦੁਬਾਰਾ ਦੇਖੋ',
  myApplications: 'ਮੇਰੀਆਂ ਅਰਜ਼ੀਆਂ',
  startNewPetition: 'ਨਵੀਂ ਅਰਜ਼ੀ ਸ਼ੁਰੂ ਕਰੋ',
  settings: 'ਸੈਟਿੰਗਾਂ',
  installArzi: 'Arzi ਇੰਸਟਾਲ ਕਰੋ',

  heroEyebrow: 'ਆਵਾਜ਼ ਰਾਹੀਂ ਸਰਕਾਰੀ ਅਰਜ਼ੀ ਲਿਖੋ · ਭਾਰਤ',
  heroHeading: 'ਬੋਲੋ।',
  heroTagline: 'ਤੁਸੀਂ ਬੋਲੋ, ਅਰਜ਼ੀ ਅਸੀਂ ਲਿਖਾਂਗੇ।',
  heroDescription:
    'ਪੈਨਸ਼ਨ, ਰਾਸ਼ਨ ਕਾਰਡ, ਜ਼ਮੀਨ ਜਾਂ RTI ਸਮੱਸਿਆ ਆਪਣੀ ਭਾਸ਼ਾ ਵਿੱਚ ਦੱਸੋ। Arzi ਜ਼ਰੂਰੀ ਵੇਰਵੇ ਪੁੱਛ ਕੇ ਸਹੀ ਦਫ਼ਤਰ ਲਈ ਅਰਜ਼ੀ ਲਿਖ ਕੇ ਪੜ੍ਹ ਕੇ ਸੁਣਾਏਗੀ।',
  heroStartSpeaking: 'ਬੋਲਣਾ ਸ਼ੁਰੂ ਕਰੋ',
  heroWatchDemo: 'ਡੈਮੋ ਦੇਖੋ',
  heroTrust1: 'ਕੋਈ ਵੀ ਭਾਰਤੀ ਭਾਸ਼ਾ',
  heroTrust2: 'ਦਸਤਖਤ ਤੋਂ ਪਹਿਲਾਂ ਪੜ੍ਹ ਕੇ ਸੁਣਾਏ',
  heroTrust3: 'ਕੋਈ ਵਾਧੂ ਗੱਲ ਨਹੀਂ ਜੋੜਦੀ',

  speakIn: 'ਭਾਸ਼ਾ ਚੁਣੋ',
  saralMode: 'ਸਧਾਰਨ ਮੋਡ',
  stopVoice: 'ਆਵਾਜ਼ ਰੋਕੋ',
  moreLanguages: 'ਹੋਰ ਭਾਸ਼ਾਵਾਂ',
  emptyGreeting: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਆਪਣੀ ਸਮੱਸਿਆ ਆਪਣੇ ਸ਼ਬਦਾਂ ਵਿੱਚ ਦੱਸੋ',
  emptyHint: 'ਹੇਠਾਂ ਲਾਲ ਬਟਨ ਦਬਾਓ ਅਤੇ ਆਪਣੀ ਸਮੱਸਿਆ ਬੋਲੋ। ਟਾਈਪ ਕਰਨ ਦੀ ਲੋੜ ਨਹੀਂ।',
  emptyDemoHintPrefix: 'ਜਾਂ ਉੱਪਰ',
  emptyDemoHintSuffix: 'ਦਬਾ ਕੇ ਨਮੂਨਾ ਅਰਜ਼ੀ ਦੇਖੋ।',
  citizenLabel: 'ਤੁਸੀਂ',
  arziLabel: 'ਅਰਜ਼ੀ',
  sending: 'ਭੇਜਿਆ ਜਾ ਰਿਹਾ ਹੈ…',
  writing: 'ਲਿਖਿਆ ਜਾ ਰਿਹਾ ਹੈ…',
  retry: 'ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ',
  readyToListen: 'ਸੁਣਨ ਲਈ ਤਿਆਰ',
  handsFree: 'ਹੈਂਡਸ-ਫ੍ਰੀ',
  noisyRoom: 'ਸ਼ੋਰ ਵਾਲਾ ਕਮਰਾ',
  pausedPrompt: "ਰੁਕਿਆ ਹੈ, 'Arzi' ਬੋਲੋ ਜਾਂ ਟੈਪ ਕਰੋ",
  listeningWake: "'Arzi' ਸੁਣ ਰਿਹਾ ਹੈ…",
  wisprLabel: 'ਬੋਲੋ ਜਾਂ ਇੱਥੇ ਟਾਈਪ ਕਰੋ',
  wisprPlaceholder: 'ਇੱਥੇ ਬੋਲੋ ਜਾਂ ਟਾਈਪ ਕਰੋ…',
  wisprHint: 'ਤੁਸੀਂ ਸਿੱਧਾ ਬੋਲ ਕੇ ਜਾਂ ਟਾਈਪ ਕਰਕੇ ਵੇਰਵੇ ਲਿਖ ਸਕਦੇ ਹੋ।',
  tapToChange: 'ਬਦਲਣ ਲਈ ਟੈਪ ਕਰੋ',
  unlockLanguageAria: 'ਭਾਸ਼ਾ ਲੌਕ ਹੈ — ਅਨਲੌਕ ਕਰਨ ਲਈ ਟੈਪ ਕਰੋ',
  switchedToastTemplate: (nativeName) =>
    `${nativeName} ਵਿੱਚ ਬਦਲਿਆ · ਬਦਲਣ ਲਈ ਟੈਪ ਕਰੋ`,

  caseFileTitle: 'ਅਰਜ਼ੀ ਵੇਰਵਾ',
  newPetition: 'ਨਵੀਂ ਅਰਜ਼ੀ',
  toLabel: 'ਸੇਵਾ ਵਿਖੇ:',
  waitingForDetails: 'ਸਮੱਸਿਆ ਦੇ ਵੇਰਵਿਆਂ ਦੀ ਉਡੀਕ…',
  stampReady: 'ਦਸਤਖਤ ਲਈ ਤਿਆਰ',
  stampDraft: 'ਖਰੜਾ',
  emptyFieldsHint:
    'ਤੁਹਾਡੇ ਬੋਲੇ ਵੇਰਵੇ (ਨਾਂ, ਪਿੰਡ/ਵਾਰਡ, ਜ਼ਿਲ੍ਹਾ, ਨੰਬਰ ਅਤੇ ਸਮੱਸਿਆ) ਇੱਥੇ ਆਪਣੇ ਆਪ ਦਿਸਣਗੇ।',
  stillNeeded: 'ਹੋਰ ਲੋੜੀਂਦਾ',
  namesSpellRight: 'ਅਰਜ਼ੀ ਜਿਨ੍ਹਾਂ ਸ਼ਬਦਾਂ ਨੂੰ ਜਾਣਦੀ ਹੈ:',
  underTheHood: 'ਹੋਰ ਵੇਰਵੇ',
  viewAllPetitionTypes: 'ਸਾਰੀਆਂ ਅਰਜ਼ੀਆਂ ਦੀਆਂ ਕਿਸਮਾਂ',
  docTypes: { ...DOC_TYPE_LABELS },

  formalApplicationTitle: 'ਰਸਮੀ ਅਰਜ਼ੀ',
  offlineEnglishNote: 'ਆਫ਼ਲਾਈਨ: ਚਿੱਠੀ ਅੰਗਰੇਜ਼ੀ ਵਿੱਚ',
  offlineTemplateBadge: 'ਆਫ਼ਲਾਈਨ ਟੈਂਪਲੇਟ ਤੋਂ ਤਿਆਰ',
  subtitleEdit: 'ਸੋਧਣਯੋਗ — ਹੇਠਾਂ ਬਦਲੋ ਜਾਂ ਸ਼ਬਦ ਚੁਣ ਕੇ ਬੋਲ ਕੇ ਠੀਕ ਕਰੋ',
  subtitleEditSaral: 'ਸੋਧਣਯੋਗ — ਸ਼ਬਦ ਟੈਪ ਕਰਕੇ ਆਵਾਜ਼ ਨਾਲ ਬਦਲੋ',
  subtitleView: 'ਆਵਾਜ਼ ਨਾਲ ਬਦਲਣ ਲਈ ਕੋਈ ਸ਼ਬਦ ਜਾਂ [ਖਾਲੀ ਥਾਂ] ਟੈਪ ਕਰੋ',
  paperView: 'ਚਿੱਠੀ ਦੇਖੋ',
  editText: 'ਲਿਖਤ ਬਦਲੋ',
  letterLanguageLabel: 'ਚਿੱਠੀ ਦੀ ਭਾਸ਼ਾ:',
  otherLanguages: 'ਹੋਰ ਭਾਸ਼ਾਵਾਂ',
  updatingLetterLang: 'ਚਿੱਠੀ ਦੀ ਭਾਸ਼ਾ ਬਦਲ ਰਹੀ ਹੈ…',
  selectedLabel: 'ਚੁਣਿਆ ਗਿਆ:',
  highlightHint: 'ਆਵਾਜ਼ ਨਾਲ ਬਦਲਣ ਲਈ ਹੇਠਾਂ ਸ਼ਬਦ ਜਾਂ [ਖਾਲੀ ਥਾਂ] ਚੁਣੋ।',
  tapToApplyFix: 'ਬੋਲਿਆ ਸੁਧਾਰ ਲਾਗੂ ਕਰੋ',
  fixSelectedByVoice: 'ਚੁਣਿਆ ਹਿੱਸਾ ਆਵਾਜ਼ ਨਾਲ ਬਦਲੋ',
  refiningEdit: 'ਸੁਧਾਰ ਲਾਗੂ ਹੋਇਆ — ਭਾਸ਼ਾ ਸੰਵਾਰੀ ਜਾ ਰਹੀ ਹੈ…',
  writingYourLetter: 'ਤੁਹਾਡੀ ਚਿੱਠੀ ਲਿਖੀ ਜਾ ਰਹੀ ਹੈ…',
  draftingSubtext: 'ਵੇਰਵੇ ਜਾਂਚ ਕੇ ਰਸਮੀ ਅਰਜ਼ੀ ਤਿਆਰ ਕੀਤੀ ਜਾ ਰਹੀ ਹੈ…',
  emptyLetterTitle: 'ਤੁਹਾਡੀ ਰਸਮੀ ਚਿੱਠੀ ਇੱਥੇ ਦਿਸੇਗੀ',
  emptyLetterBody:
    'ਖੱਬੇ ਪਾਸੇ ਆਪਣੀ ਸਮੱਸਿਆ ਬੋਲੋ (ਜਾਂ ਡੈਮੋ ਦੇਖੋ)। Arzi ਅਰਜ਼ੀ ਲਿਖ ਕੇ ਪੜ੍ਹ ਕੇ ਸੁਣਾਏਗੀ।',
  readItToMe: 'ਮੈਨੂੰ ਪੜ੍ਹ ਕੇ ਸੁਣਾਓ',
  downloadPdf: 'PDF ਡਾਊਨਲੋਡ',
  preparingPdf: 'PDF ਤਿਆਰ ਹੋ ਰਹੀ ਹੈ…',
  shareWhatsApp: 'WhatsApp ਤੇ ਭੇਜੋ',
  copyText: 'ਟੈਕਸਟ ਕਾਪੀ ਕਰੋ',
  copied: 'ਕਾਪੀ ਹੋ ਗਿਆ',

  whereToSubmitTitle: 'ਕਿੱਥੇ ਜਮ੍ਹਾਂ ਕਰਨੀ ਹੈ',
  whereToSubmitSubtitle: 'ਚਿੱਠੀ ਤਿਆਰ ਹੋਣ ਤੋਂ ਬਾਅਦ ਅਗਲੇ ਕਦਮ',
  readThisToMe: 'ਇਹ ਪੜ੍ਹ ਕੇ ਸੁਣਾਓ',
  officeToSubmitTo: 'ਜਮ੍ਹਾਂ ਕਰਨ ਵਾਲਾ ਦਫ਼ਤਰ',
  throughLabel: 'ਰਾਹੀਂ:',
  addressedAsLabel: 'ਪਤਾ:',
  whereToFindIt: 'ਕਿੱਥੇ ਮਿਲੇਗਾ',
  whatToCarry: 'ਨਾਲ ਕੀ ਲੈ ਕੇ ਜਾਣਾ ਹੈ',
  fileOnline: 'ਆਨਲਾਈਨ ਜਮ੍ਹਾਂ ਕਰਨਾ?',
  checklistTitle: 'ਜਮ੍ਹਾਂ ਕਰਨ ਦੀ ਸੂਚੀ',
  checklistVoiceHint: 'ਅਗਲੇ ਕਦਮ ਤੇ ਟਿੱਕ ਕਰਨ ਲਈ "ਹੋ ਗਿਆ" ਬੋਲੋ',
};

const OR_STRINGS: UiStrings = {
  ...EN_STRINGS,
  tagline: 'ଆପଣ କୁହନ୍ତୁ, ଦରଖାସ୍ତ ଆମେ ଲେଖିବୁ।',
  demo: 'ଡେମୋ',
  myApplications: 'ମୋ ଦରଖାସ୍ତ',
  startNewPetition: 'ନୂଆ ଦରଖାସ୍ତ ଆରମ୍ଭ କରନ୍ତୁ',
  settings: 'ସେଟିଂସ୍',
  heroEyebrow: 'ଭଏସ୍ ସରକାରୀ ଦରଖାସ୍ତ ଲେଖକ · ଭାରତ',
  heroHeading: 'କୁହନ୍ତୁ।',
  heroTagline: 'ଆପଣ କୁହନ୍ତୁ, ଦରଖାସ୍ତ ଆମେ ଲେଖିବୁ।',
  heroDescription:
    'ପେନସନ, ରେସନ କାର୍ଡ, ଜମି ବା RTI ସମସ୍ୟା ଆପଣଙ୍କ ଭାଷାରେ କୁହନ୍ତୁ। Arzi ଆବଶ୍ୟକ ତଥ୍ୟ ପଚାରି ସଠିକ୍ ଅଫିସ୍ ପାଇଁ ଦରଖାସ୍ତ ଲେଖି ପଢ଼ି ଶୁଣାଇବ।',
  heroStartSpeaking: 'କହିବା ଆରମ୍ଭ କରନ୍ତୁ',
  heroWatchDemo: 'ଡେମୋ ଦେଖନ୍ତୁ',
  speakIn: 'ଭାଷା ବାଛନ୍ତୁ',
  saralMode: 'ସରଳ ମୋଡ୍',
  stopVoice: 'ଆୱାଜ୍ ବନ୍ଦ',
  moreLanguages: 'ଅଧିକ ଭାଷା',
  emptyGreeting: 'ନମସ୍କାର! ଆପଣଙ୍କ ଅସୁବିଧା ନିଜ ଭାଷାରେ କୁହନ୍ତୁ',
  emptyHint: 'ତଳର ଲାଲ୍ ବଟନ୍ ଦବାଇ ଆପଣଙ୍କ ସମସ୍ୟା କୁହନ୍ତୁ। ଟାଇପ୍ ଦରକାର ନାହିଁ।',
  citizenLabel: 'ଆପଣ',
  arziLabel: 'ଅର୍ଜି',
  readyToListen: 'ଶୁଣିବାକୁ ପ୍ରସ୍ତୁତ',
  handsFree: 'ହ୍ୟାଣ୍ଡସ୍-ଫ୍ରି',
  noisyRoom: 'ଶବ୍ଦଯୁକ୍ତ କୋଠରୀ',
  tapToChange: 'ବଦଳାଇବାକୁ ଟ୍ୟାପ୍ କରନ୍ତୁ',
  switchedToastTemplate: (nativeName) =>
    `${nativeName} କୁ ବଦଳାଗଲା · ବଦଳାଇବାକୁ ଟ୍ୟାପ୍ କରନ୍ତୁ`,
  caseFileTitle: 'ଦରଖାସ୍ତ ବିବରଣୀ',
  newPetition: 'ନୂଆ ଦରଖାସ୍ତ',
  toLabel: 'ପ୍ରତି:',
  stampReady: 'ଦସ୍ତଖତ ପାଇଁ ପ୍ରସ୍ତୁତ',
  stampDraft: 'ଖସଡ଼ା',
  stillNeeded: 'ଆହୁରି ଦରକାର',
  formalApplicationTitle: 'ଆନୁଷ୍ଠାନିକ ଦରଖାସ୍ତ',
  letterLanguageLabel: 'ଚିଠିର ଭାଷା:',
  otherLanguages: 'ଅନ୍ୟ ଭାଷା',
  writingYourLetter: 'ଆପଣଙ୍କ ଚିଠି ଲେଖାଯାଉଛି…',
  readItToMe: 'ମୋତେ ପଢ଼ି ଶୁଣାନ୍ତୁ',
  downloadPdf: 'PDF ଡାଉନଲୋଡ୍',
  shareWhatsApp: 'WhatsApp ରେ ପଠାନ୍ତୁ',
  copyText: 'କପି କରନ୍ତୁ',
  copied: 'କପି ହେଲା',
  whereToSubmitTitle: 'କେଉଁଠି ଜମା କରିବେ',
  readThisToMe: 'ଏହା ପଢ଼ି ଶୁଣାନ୍ତୁ',
  officeToSubmitTo: 'ଜମା କରିବାର ଅଫିସ୍',
  whereToFindIt: 'କେଉଁଠି ମିଳିବ',
  whatToCarry: 'ସାଙ୍ଗରେ କଣ ନେବେ',
  fileOnline: 'ଅନଲାଇନ୍ ଜମା କରିବେ?',
  checklistTitle: 'ଜମା ତାଲିକା',
};

const AS_STRINGS: UiStrings = {
  ...EN_STRINGS,
  tagline: 'আপুনি কওক, আবেদন আমি লিখিম।',
  demo: 'ডেমো',
  myApplications: 'মোৰ আবেদনসমূহ',
  startNewPetition: 'নতুন আবেদন আৰম্ভ কৰক',
  settings: 'ছেটিংছ',
  heroEyebrow: 'কণ্ঠস্বৰ চৰকাৰী আবেদন লেখক · ভাৰত',
  heroHeading: 'কওক।',
  heroTagline: 'আপুনি কওক, আবেদন আমি লিখিম।',
  heroDescription:
    'পেন্সন, ৰেচন কাৰ্ড, মাটি বা RTI সমস্যা নিজৰ ভাষাত কওক। Arzi প্ৰয়োজনীয় তথ্য সুধি সঠিক কাৰ্যালয়লৈ আনুষ্ঠানিক আবেদন লিখি পঢ়ি শুনাব।',
  heroStartSpeaking: 'কোৱা আৰম্ভ কৰক',
  heroWatchDemo: 'ডেমো চাওক',
  speakIn: 'ভাষা বাছনি কৰক',
  saralMode: 'সৰল মোড',
  stopVoice: 'মাত বন্ধ কৰক',
  moreLanguages: 'অধিক ভাষা',
  emptyGreeting: 'নমস্কাৰ! আপোনাৰ সমস্যাৰ কথা নিজৰ ভাষাত কওক',
  emptyHint: 'তলৰ ৰঙা বুটামটো টিপি আপোনাৰ সমস্যা কওক। টাইপ কৰাৰ প্ৰয়োজন নাই।',
  citizenLabel: 'আপুনি',
  arziLabel: 'আৰ্জি',
  readyToListen: 'শুনিবলৈ সাজু',
  handsFree: 'হেণ্ডছ-ফ্ৰী',
  noisyRoom: 'কোলাহলপূৰ্ণ কোঠা',
  tapToChange: 'সলনি কৰিবলৈ টিপক',
  switchedToastTemplate: (nativeName) =>
    `${nativeName} লৈ সলনি হ'ল · সলনি কৰিবলৈ টিপক`,
  caseFileTitle: 'আবেদনৰ বিৱৰণ',
  newPetition: 'নতুন আবেদন',
  toLabel: 'প্ৰতি:',
  stampReady: 'চহীৰ বাবে সাজু',
  stampDraft: 'খচৰা',
  stillNeeded: 'আৰু প্ৰয়োজন',
  formalApplicationTitle: 'আনুষ্ঠানিক আবেদন',
  letterLanguageLabel: 'চিঠিৰ ভাষা:',
  otherLanguages: 'অন্য ভাষা',
  writingYourLetter: 'আপোনাৰ চিঠি লিখা হৈছে…',
  readItToMe: 'মোক পঢ়ি শুনাওক',
  downloadPdf: 'PDF ডাউনলোড',
  shareWhatsApp: 'WhatsApp ত পঠিয়াওক',
  copyText: 'কপি কৰক',
  copied: 'কপি হ’ল',
  whereToSubmitTitle: 'ক’ত জমা দিব',
  readThisToMe: 'এইটো পঢ়ি শুনাওক',
  officeToSubmitTo: 'জমা দিবলগীয়া কাৰ্যালয়',
  whereToFindIt: 'ক’ত পাব',
  whatToCarry: 'লগত কি নিব',
  fileOnline: 'অনলাইন জমা দিবনে?',
  checklistTitle: 'জমা দিয়াৰ তালিকা',
};

const UR_STRINGS: UiStrings = {
  ...EN_STRINGS,
  tagline: 'آپ بولیے، درخواست ہم لکھیں گے۔',
  demo: 'ڈیمو',
  replayDemo: 'دوبارہ دیکھیں',
  myApplications: 'میری درخواستیں',
  startNewPetition: 'نئی درخواست شروع کریں',
  settings: 'سیٹنگز',
  installArzi: 'Arzi انسٹال کریں',
  heroEyebrow: 'آواز سے سرکاری درخواست لکھیں · بھارت',
  heroHeading: 'بولیے۔',
  heroTagline: 'آپ بولیے، درخواست ہم لکھیں گے۔',
  heroDescription:
    'پنشن، راشن کارڈ، زمین یا RTI کا مسئلہ اپنی زبان میں بیان کریں۔ Arzi صرف ضروری معلومات پوچھ کر درست دفتر کے لیے باضابطہ درخواست لکھ کر سنائے گی۔',
  heroStartSpeaking: 'بولنا شروع کریں',
  heroWatchDemo: 'ڈیمو دیکھیں',
  heroTrust1: 'کوئی بھی بھارتی زبان',
  heroTrust2: 'دستخط سے پہلے پڑھ کر سنائے',
  heroTrust3: 'اپنی طرف سے کچھ نہیں جوڑتی',
  speakIn: 'زبان منتخب کریں',
  saralMode: 'آسان موڈ',
  stopVoice: 'آواز روکیں',
  moreLanguages: 'مزید زبانیں',
  emptyGreeting: 'آداب! اپنا مسئلہ اپنے الفاظ میں بتائیے',
  emptyHint: 'نیچے سرخ بٹن دبائیں اور اپنا مسئلہ بتائیں۔ ٹائپ کرنے کی ضرورت نہیں۔',
  citizenLabel: 'آپ',
  arziLabel: 'عرضی',
  sending: 'بھیجا جا رہا ہے…',
  writing: 'لکھا جا رہا ہے…',
  retry: 'دوبارہ کوشش کریں',
  readyToListen: 'سننے کے لیے تیار',
  handsFree: 'ہینڈز فری',
  noisyRoom: 'شور والا کمرہ',
  pausedPrompt: "رکا ہوا ہے، 'Arzi' بولیں یا ٹیپ کریں",
  listeningWake: "'Arzi' سن رہا ہے…",
  wisprLabel: 'بولیں یا یہاں ٹائپ کریں',
  wisprPlaceholder: 'یہاں بولیں یا ٹائپ کریں…',
  tapToChange: 'تبدیل کرنے کے لیے ٹیپ کریں',
  unlockLanguageAria: 'زبان مقفل ہے — کھولنے کے لیے ٹیپ کریں',
  switchedToastTemplate: (nativeName) =>
    `${nativeName} میں تبدیل ہو گیا · تبدیل کرنے کے لیے ٹیپ کریں`,
  caseFileTitle: 'درخواست کی تفصیل',
  newPetition: 'نئی درخواست',
  toLabel: 'بخدمت:',
  waitingForDetails: 'مسئلے کی تفصیل کا انتظار ہے…',
  stampReady: 'دستخط کے لیے تیار',
  stampDraft: 'مسودہ',
  stillNeeded: 'مزید درکار ہے',
  namesSpellRight: 'الفاظ جو عرضی جانتی ہے:',
  underTheHood: 'تفصیلات',
  viewAllPetitionTypes: 'تمام درخواست کی اقسام دیکھیں',
  formalApplicationTitle: 'باضابطہ درخواست',
  letterLanguageLabel: 'درخواست کی زبان:',
  otherLanguages: 'دیگر زبانیں',
  writingYourLetter: 'آپ کی درخواست لکھی جا رہی ہے…',
  readItToMe: 'مجھے پڑھ کر سنائیں',
  downloadPdf: 'PDF ڈاؤن لوڈ کریں',
  preparingPdf: 'PDF بن رہی ہے…',
  shareWhatsApp: 'WhatsApp پر بھیجیں',
  copyText: 'متن کاپی کریں',
  copied: 'کاپی ہو گیا',
  whereToSubmitTitle: 'کہاں جمع کرائیں',
  whereToSubmitSubtitle: 'درخواست تیار ہونے کے بعد اگلے مراحل',
  readThisToMe: 'یہ پڑھ کر سنائیں',
  officeToSubmitTo: 'جمع کرانے کا دفتر',
  throughLabel: 'بذریعہ:',
  addressedAsLabel: 'پتہ:',
  whereToFindIt: 'کہاں ملے گا',
  whatToCarry: 'ساتھ کیا لے جائیں',
  fileOnline: 'آن لائن جمع کرائیں؟',
  checklistTitle: 'جمع کرانے کی فہرست',
  checklistVoiceHint: 'اگلا مرحلہ نشان زد کرنے کے لیے "ہو گیا" بولیں',
};

const UI_STRINGS_MAP: Record<LanguageCode, UiStrings> = {
  en: EN_STRINGS,
  hi: HI_STRINGS,
  ta: TA_STRINGS,
  kn: KN_STRINGS,
  te: TE_STRINGS,
  bn: BN_STRINGS,
  mr: MR_STRINGS,
  ml: ML_STRINGS,
  gu: GU_STRINGS,
  pa: PA_STRINGS,
  or: OR_STRINGS,
  as: AS_STRINGS,
  ur: UR_STRINGS,
};

export function getUiStrings(lang: LanguageCode): UiStrings {
  return UI_STRINGS_MAP[lang] || EN_STRINGS;
}

export function buildSwitchedLanguageToast(lang: LanguageCode): string {
  const nativeName = LANGUAGE_OPTIONS_BY_CODE.get(lang)?.nativeName || lang;
  return getUiStrings(lang).switchedToastTemplate(nativeName);
}
