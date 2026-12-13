import { CaseField, LanguageCode, LetterSelection } from '../types';

/**
 * Normalizes Devanagari/Indic/Latin text for consistent voice command matching
 * (handles composed vs decomposed nukta characters like अर्ज़ी / अर्ज़ी).
 */
function normalizeVoiceText(raw: string): string {
  return raw.normalize('NFC').trim();
}

const LATIN_WAKE_WORD_REGEX = /\b(arzi|arzee|arji|bolo)\b/i;
const INDIC_WAKE_WORD_REGEX =
  /(अर्ज़ी|अर्जी|अर्ज़ी|बोलो|அர்ஜி|அர்ஸி|আর্জি|আরজি|అర్జీ|अर्ज|ಅರ್ಜಿ|അർജി|અરજી|ਅਰਜ਼ੀ|ਅਰਜੀ|ଅର୍ଜି|অৰ্জি|عرضی|ارضی)/;

/**
 * Matches wake words: "Arzi" (across Latin and Indic scripts) and "Bolo" / "बोलो".
 */
export function containsWakeWord(transcript: string): boolean {
  const clean = normalizeVoiceText(transcript);
  if (!clean) return false;
  return LATIN_WAKE_WORD_REGEX.test(clean) || INDIC_WAKE_WORD_REGEX.test(clean);
}

const STOP_LOOP_REGEX =
  /^(?:please\s+)?(?:stop(?:\s+(?:listening|now|it|arzi))?|pause(?:\s+listening)?|ruko|ruk\s+jao|band\s+karo|bas(?:\s+karo)?|nillu|niruthu|niruthunga|thamo|bondho\s+koro|aapu|aagandi|thamba|nillisi|nirthu|nirthoo|roko|band\s+kar|atako|rokho|ruko\s+zara|रुको|रुक\s+जाओ|बंद\s+करो|बस\s+करो|நில்லு|நிறுத்து|நிறுத்துங்கள்|থামো|বন্ধ\s+করো|ఆపు|ఆగండి|थांबा|बंद\s+करा|ನಿಲ್ಲು|ನಿಲ್ಲಿಸಿ|നിർത്തൂ|നിർത്തുക|રોકો|બંધ\s+કરો|ਰੁਕੋ|ਬੰਦ\s+ਕਰੋ|ଅଟକ|ବନ୍ଦ\s+କର|ৰখ|বন্ধ\s+কৰক|رکو|رک\s+جاؤ|بند\s+کرو)$/i;

/**
 * Matches pause/stop voice commands in Conversation mode:
 * "stop", "ruko", "nillu", "niruthu", and equivalents across all 13 Indian languages.
 */
export function isStopConversationCommand(transcript: string): boolean {
  const clean = normalizeVoiceText(transcript)
    .replace(/[.!?।,؟]+$/g, '')
    .trim();
  if (!clean) return false;
  return STOP_LOOP_REGEX.test(clean);
}

export type ReadyLetterCommand =
  | { type: 'read' }
  | { type: 'download' }
  | { type: 'whatsapp' }
  | { type: 'start_again' }
  | { type: 'change_field'; fieldQuery: string };

const READ_COMMAND_REGEX =
  /^(?:please\s+)?(?:read(?:\s+(?:it|the\s+full\s+letter|full\s+letter|the\s+letter|letter|aloud))?(?:\s+(?:to\s+me|aloud))?|padho|padhkar\s+sunao|sunao|padi|padinga|vasichu\s+kattu|poro|pore\s+shonao|chaduvu|chadavandi|vacha|odu|odi|vayikku|vayikkuka|vancho|parho|padha|porha|parh\s+kar\s+sunao|पढ़ो|पढ़ो|पढ़कर\s+सुनाओ|पढ़िए|पढ़िए|सुनाओ|पूरा\s+पत्र\s+पढ़ो|படி|படியுங்கள்|வாசி|வாசியுங்கள்|পড়ো|পড়ে\s+শোনাও|পড়ুন|చదువు|చదవండి|वाचा|वाचून\s+दाखवा|ಓದು|ಓದಿ|വായിക്കൂ|വായിക്കുക|વાંચો|વાંચી\s+સંભળાવો|ਪੜ੍ਹੋ|ਪੜ੍ਹ\s+ਕੇ\s+ਸੁਣਾਓ|ପଢ଼|ପଢ଼ି\s+ଶୁଣାଅ|পঢ়া|পঢ়ি\s+শুনাওক|پڑھو|پڑھ\s+کر\s+سناؤ|سناؤ)$/i;

const DOWNLOAD_COMMAND_REGEX =
  /^(?:please\s+)?(?:download(?:\s+(?:it|pdf|the\s+letter|letter))?|save(?:\s+(?:it|pdf|letter))?|print(?:\s+(?:it|pdf|letter))?|pdf|डाउनलोड(?:\s+करो|\s+कीजिए)?|पीडीएफ(?:\s*डाउनलोड)?|டவுன்லோட்(?:\s+செய்|\s+செய்யவும்)?|பதிவிறக்கு|பதிவிறக்கம்|ডাউনলোড(?:\s+করো|\s+করুন)?|డౌన్‌లోడ్(?:\s+చేయి|\s+చేయండి)?|डाऊनलोड(?:\s+करा)?|ಡೌನ್‌ಲೋಡ್(?:\s+ಮಾಡಿ)?|ഡൗൺലോഡ്(?:\s+ചെയ്യൂ)?|ડાઉનલોડ(?:\s+કરો)?|ਡਾਊਨਲੋਡ(?:\s+ਕਰੋ)?|ଡାଉନଲୋଡ୍(?:\s+କର)?|ডাউনলোড(?:\s+কৰক)?|ڈاؤن\s*لوڈ(?:\s+کرو|\s+کریں)?)$/i;

const WHATSAPP_COMMAND_REGEX =
  /^(?:please\s+)?(?:(?:share|send)(?:\s+(?:it|letter))?\s+(?:on|via|to)\s+)?(?:whatsapp|whats\s+app)|(?:bhejo|anuppu|anuppunga|pathao|pampu|pampandi|pathva|kaluhisi|ayakku|moklo|bhejo|patha|pothua)|(?:व्हाट्सऐप|व्हाट्सएप)(?:\s+(?:पर\s+)?भेजो)?|भेजो|வாட்ஸ்அப்(?:\s*அனுப்பு|\s*அனுப்புங்கள்)?|அனுப்பு|அனுப்புங்கள்|হোয়াটসঅ্যাপ(?:\s+পাঠাও|\s+করো)?|পাঠাও|পাঠান|వాట్సాప్(?:\s+పంపు|\s+పంపండి)?|పంపు|పంపండి|व्हॉट्सअॅप(?:\s+पाठवा)?|पाठवा|ವಾಟ್ಸಾಪ್(?:\s+ಕಳುಹಿಸಿ)?|ಕಳುಹಿಸಿ|വാട്സ്ആപ്പ്(?:\s+അയക്കൂ)?|അയക്കൂ|વોટ્સએપ(?:\s+મોકલો)?|મોકલો|ਵਟਸਐਪ(?:\s+ਭੇਜੋ)?|ਭੇਜੋ|ହ୍ୱାଟ୍ସଆପ୍(?:\s+ପଠାଅ)?|ପଠାଅ|হোৱাটছএপ(?:\s+পঠিয়াওক)?|পঠিয়াওক|واٹس\s*ایپ(?:\s+بھیجو|\s+پر\s+بھیجو)?|بھیجو$/i;

const START_AGAIN_COMMAND_REGEX =
  /^(?:please\s+)?(?:start\s+again|start\s+over|new\s+arzi|new\s+petition|new\s+letter|restart|phir\s+se\s+shuru|nayi\s+arzi|meendum|pudhu\s+manuv|abar\s+shuru|notun\s+chithi|malli\s+modalu|punha\s+suru|matte\s+shuru|veendum\s+thudangu|fari\s+sharu|navin\s+arji|dubara\s+shuru|puni\s+arambha|akou\s+arambha|dobara\s+shuru|नई\s*(?:अर्ज़ी|अर्जी|अर्ज़ी)|नया\s+आवेदन|फिर\s+से\s+शुरू(?:\s+करो)?|மீண்டும்\s+தொடங்கு|புதிய\s+மனு|আবার\s+শুরু(?:\s+করো)?|নতুন\s+আবেদন|మళ్ళీ\s+ప్రారంభించు|కొత్త\s+అర్జీ|पुन्हा\s+सुरू(?:\s+करा)?|नवीन\s+अर्ज|ಮತ್ತೆ\s+ಪ್ರಾರಂಭಿಸಿ|ಹೊಸ\s+ಅರ್ಜಿ|വീണ്ടും\s+തുടങ്ങൂ|പുതിയ\s+അപേക്ഷ|ફરીથી\s+શરૂ(?:\s+કરો)?|નવી\s+અરજી|ਦੁਬਾਰਾ\s+ਸ਼ੁਰੂ(?:\s+ਕਰੋ)?|ਨਵੀਂ\s+ਅਰਜ਼ੀ|ପୁଣି\s+ଆରମ୍ଭ(?:\s+କର)?|ନୂଆ\s+ଆବେଦନ|আকৌ\s+আৰম্ভ(?:\s+কৰক)?|নতুন\s+আবেদন|دوبارہ\s+شروع(?:\s+کرو)?|نئی\s+درخواست)$/i;

/**
 * Parses post-letter-ready voice commands across all 13 supported languages:
 * - read / full letter
 * - download / PDF
 * - WhatsApp / send
 * - start again / new petition
 * - change [field]
 */
export function parseReadyLetterCommand(
  transcript: string
): ReadyLetterCommand | null {
  const clean = normalizeVoiceText(transcript)
    .replace(/[.!?।,؟]+$/g, '')
    .trim();
  if (!clean) return null;

  if (READ_COMMAND_REGEX.test(clean)) {
    return { type: 'read' };
  }

  if (DOWNLOAD_COMMAND_REGEX.test(clean)) {
    return { type: 'download' };
  }

  if (WHATSAPP_COMMAND_REGEX.test(clean)) {
    return { type: 'whatsapp' };
  }

  if (START_AGAIN_COMMAND_REGEX.test(clean)) {
    return { type: 'start_again' };
  }

  // Change [field] (English & Hindi)
  const changeEnMatch = clean.match(
    /^(?:please\s+)?(?:change|edit|fix|update)\s+(?:the\s+|my\s+)?(.+)$/i
  );
  if (changeEnMatch?.[1]?.trim()) {
    return {
      type: 'change_field',
      fieldQuery: changeEnMatch[1].trim(),
    };
  }

  const changeHiSuffixMatch = clean.match(
    /^(.+?)\s+(?:बदलो|बदलें|बदल\s+दो|बदल\s+दीजिए|सुधारो|ठीक\s+करो)$/i
  );
  if (changeHiSuffixMatch?.[1]?.trim()) {
    return {
      type: 'change_field',
      fieldQuery: changeHiSuffixMatch[1].trim(),
    };
  }

  const changeHiPrefixMatch = clean.match(
    /^(?:बदलो|बदलें|सुधारो)\s+(.+)$/i
  );
  if (changeHiPrefixMatch?.[1]?.trim()) {
    return {
      type: 'change_field',
      fieldQuery: changeHiPrefixMatch[1].trim(),
    };
  }

  return null;
}

export const HANDS_FREE_GREETING_BY_LANG: Record<LanguageCode, string> = {
  hi: 'नमस्ते! अपनी समस्या बताइए।',
  en: 'Namaste! Tell me your problem.',
  ta: 'வணக்கம்! உங்கள் பிரச்சனையைச் சொல்லுங்கள்.',
  bn: 'নমস্কার! আপনার সমস্যার কথা বলুন।',
  te: 'నమస్కారం! మీ సమస్యను చెప్పండి.',
  mr: 'नमस्कार! तुमची अडचण सांगा.',
  kn: 'ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಸಮಸ್ಯೆಯನ್ನು ಹೇಳಿ.',
  ml: 'നമസ്കാരം! നിങ്ങളുടെ പ്രശ്നം പറയൂ.',
  gu: 'નમસ્તે! તમારી સમસ્યા જણાવો.',
  pa: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਆਪਣੀ ਸਮੱਸਿਆ ਦੱਸੋ।',
  or: 'ନମସ୍କାର! ଆପଣଙ୍କ ଅସୁବିଧା କୁହନ୍ତୁ।',
  as: 'নমস্কাৰ! আপোনাৰ সমস্যাৰ কথা কওক।',
  ur: 'آداب! اپنا مسئلہ بتائیے۔',
};

export function getHandsFreeGreeting(lang: LanguageCode): string {
  return HANDS_FREE_GREETING_BY_LANG[lang] || HANDS_FREE_GREETING_BY_LANG.en;
}

export const READY_LETTER_ACTION_PROMPT_BY_LANG: Record<LanguageCode, string> = {
  hi: 'क्या मैं पूरा पत्र पढ़कर सुनाऊं, डाउनलोड करूं, या व्हाट्सऐप पर भेजूं?',
  en: 'Should I read the full letter, download it, or send on WhatsApp?',
  ta: 'முழு கடிதத்தையும் படிக்கட்டுமா, பதிவிறக்கட்டுமா, அல்லது வாட்ஸ்அப்பில் அனுப்பட்டும்மா?',
  bn: 'আমি কি পুরো চিঠিটা পড়ে শোনাব, ডাউনলোড করব, নাকি হোয়াটসঅ্যাপে পাঠাব?',
  te: 'నేను పూర్తి లేఖను చదవాలా, డౌన్‌లోడ్ చేయాలా, లేదా వాట్సాప్‌లో పంపాలా?',
  mr: 'मी संपूर्ण पत्र वाचून दाखवू, डाऊनलोड करू, की व्हॉट्सअॅपवर पाठवू?',
  kn: 'ನಾನು ಪೂರ್ತಿ ಪತ್ರವನ್ನು ಓದಲೇ, ಡೌನ್‌ಲೋಡ್ ಮಾಡಲೇ, ಅಥವಾ ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ ಕಳುಹಿಸಲೇ?',
  ml: 'ഞാൻ മുഴുവൻ കത്തും വായിക്കണോ, ഡൗൺലോഡ് ചെയ്യണോ, അതോ വാട്സ്ആപ്പിൽ അയക്കണോ?',
  gu: 'શું હું આખો પત્ર વાંચી સંભળાવું, ડાઉનલોડ કરું, કે વોટ્સએપ પર મોકલું?',
  pa: 'ਕੀ ਮੈਂ ਪੂਰਾ ਪੱਤਰ ਪੜ੍ਹ ਕੇ ਸੁਣਾਵਾਂ, ਡਾਊਨਲੋਡ ਕਰਾਂ, ਜਾਂ ਵਟਸਐਪ ਤੇ ਭੇਜਾਂ?',
  or: 'ମୁଁ ପୁରା ଚିଠିଟି ପଢ଼ି ଶୁଣାଇବି, ଡାଉନଲୋଡ୍ କରିବି, ନା ହ୍ୱାଟ୍ସଆପ୍‌ରେ ପଠାଇବି?',
  as: 'মই সম্পূৰ্ণ চিঠিখন পঢ়ি শুনাম নে, ডাউনলোড কৰিম, নে হোৱাটছএপত পঠিয়াম?',
  ur: 'کیا میں پورا خط پڑھ کر سناؤں، ڈاؤن لوڈ کروں، یا واٹس ایپ پر بھیجوں؟',
};

export function getReadyLetterActionPrompt(lang: LanguageCode): string {
  return (
    READY_LETTER_ACTION_PROMPT_BY_LANG[lang] ||
    READY_LETTER_ACTION_PROMPT_BY_LANG.en
  );
}

export type MicVisualState = 'idle' | 'listening' | 'thinking' | 'speaking';

export interface MicStateLabels {
  idle: string;
  listening: string;
  thinking: string;
  speaking: string;
}

export const MIC_STATE_LABELS_BY_LANG: Record<LanguageCode, MicStateLabels> = {
  hi: {
    idle: 'बोलने के लिए दबाएं',
    listening: 'सुन रहे हैं…',
    thinking: 'सोच रहे हैं…',
    speaking: 'बोल रहे हैं…',
  },
  en: {
    idle: 'Tap to speak',
    listening: 'Listening…',
    thinking: 'Thinking…',
    speaking: 'Speaking…',
  },
  ta: {
    idle: 'பேசத் தட்டவும்',
    listening: 'கேட்கிறது…',
    thinking: 'யோசிக்கிறது…',
    speaking: 'பேசுகிறது…',
  },
  bn: {
    idle: 'বলতে ট্যাপ করুন',
    listening: 'শুনছি…',
    thinking: 'ভাবছি…',
    speaking: 'বলছি…',
  },
  te: {
    idle: 'మాట్లాడటానికి నొక్కండి',
    listening: 'వింటోంది…',
    thinking: 'ఆలోచిస్తోంది…',
    speaking: 'మాట్లాడుతోంది…',
  },
  mr: {
    idle: 'बोलण्यासाठी दाबा',
    listening: 'ऐकत आहे…',
    thinking: 'विचार करत आहे…',
    speaking: 'बोलत आहे…',
  },
  kn: {
    idle: 'ಮಾತನಾಡಲು ಒತ್ತಿರಿ',
    listening: 'ಕೇಳುತ್ತಿದೆ…',
    thinking: 'ಯೋಚಿಸುತ್ತಿದೆ…',
    speaking: 'ಮಾತನಾಡುತ್ತಿದೆ…',
  },
  ml: {
    idle: 'സംസാരിക്കാൻ തൊടുക',
    listening: 'കേൾക്കുന്നു…',
    thinking: 'ആലോചിക്കുന്നു…',
    speaking: 'സംസാരിക്കുന്നു…',
  },
  gu: {
    idle: 'બોલવા માટે દબાવો',
    listening: 'સાંભળી રહ્યા છીએ…',
    thinking: 'વિચારી રહ્યા છીએ…',
    speaking: 'બોલી રહ્યા છીએ…',
  },
  pa: {
    idle: 'ਬੋਲਣ ਲਈ ਦਬਾਓ',
    listening: 'ਸੁਣ ਰਹੇ ਹਾਂ…',
    thinking: 'ਸੋਚ ਰਹੇ ਹਾਂ…',
    speaking: 'ਬੋਲ ਰਹੇ ਹਾਂ…',
  },
  or: {
    idle: 'କହିବା ପାଇଁ ଦବାନ୍ତୁ',
    listening: 'ଶୁଣୁଛି…',
    thinking: 'ଭାବୁଛି…',
    speaking: 'କହୁଛି…',
  },
  as: {
    idle: 'ক’বলৈ টিপক',
    listening: 'শুনি আছো…',
    thinking: 'ভাবি আছো…',
    speaking: 'কৈ আছো…',
  },
  ur: {
    idle: 'بولنے کے لیے دبائیں',
    listening: 'سن رہے ہیں…',
    thinking: 'سوچ رہے ہیں…',
    speaking: 'بول رہے ہیں…',
  },
};

export function getMicStateLabel(
  lang: LanguageCode,
  state: MicVisualState
): string {
  const labels = MIC_STATE_LABELS_BY_LANG[lang] || MIC_STATE_LABELS_BY_LANG.en;
  return labels[state];
}

const FIELD_ALIAS_SPECS: Array<{
  queryPattern: RegExp;
  fieldLabelPattern: RegExp;
  letterFallbackPattern?: RegExp;
}> = [
  {
    queryPattern: /^(name|full\s*name|applicant\s*name|my\s*name|नाम|मेरा\s*नाम)$/i,
    fieldLabelPattern: /^(applicant\s*)?(full\s*)?(name|citizen|petitioner|नाम)$/i,
  },
  {
    queryPattern: /^(village|ward|gram|गाँव|गांव|ग्राम)$/i,
    fieldLabelPattern: /^(village|ward|gram|गाँव|ग्राम|கிராமம்|ஊர்|গ্রাম|గ్రామం)$/i,
  },
  {
    queryPattern: /^(taluk|taluka|block|tehsil|mandal|ब्लॉक|तहसील|तालुका|प्रखंड)$/i,
    fieldLabelPattern: /^(taluk|taluka|block|tehsil|mandal|sub-?division|ब्लॉक|तहसील|तालुका|प्रखंड|வட்டம்|தாலுகா|మండలం)$/i,
  },
  {
    queryPattern: /^(district|dist|जिला|ज़िला|जिल्हा)$/i,
    fieldLabelPattern: /^(district|जिला|ज़िला|जिल्हा|மாவட்டம்|জেলা|జిల్లా)$/i,
  },
  {
    queryPattern: /^(state|राज्य)$/i,
    fieldLabelPattern: /^(state|राज्य|மாநிலம்|রাজ্য|రాష్ట్రం)$/i,
  },
  {
    queryPattern: /^(location|address|place|पता|जगह)$/i,
    fieldLabelPattern: /^(location|address|village|district|place|पता)$/i,
  },
  {
    queryPattern: /^(pin\s*code|pincode|पिन\s*कोड)$/i,
    fieldLabelPattern: /^(pin\s*code|pincode|पिन\s*कोड)$/i,
  },
  {
    queryPattern: /^(pension\s*id|ppo|id|number|नंबर|आईडी)$/i,
    fieldLabelPattern: /(id|number|card|ref|ppo|khata|khasra|survey|patta)/i,
  },
  {
    queryPattern: /^(ration\s*card|card\s*number|राशन\s*कार्ड)$/i,
    fieldLabelPattern: /ration\s*card|card\s*number|application/i,
  },
  {
    queryPattern: /^(last\s*paid|month|date|incident\s*date|तारीख|महीना)$/i,
    fieldLabelPattern: /last\s*paid|last\s*payment|since|month|date/i,
    letterFallbackPattern: /Date:\s*([^\n]+)/i,
  },
  {
    queryPattern: /^(issue|problem|details|subject|information|समस्या|विवरण)$/i,
    fieldLabelPattern: /issue|problem|information|details|subject/i,
    letterFallbackPattern: /Details of issue:\s*([^\n]+)/i,
  },
  {
    queryPattern: /^(mobile|phone|mobile\s*number|फोन|मोबाइल)$/i,
    fieldLabelPattern: /mobile|phone/i,
    letterFallbackPattern: /Mobile:\s*([^\n]+)/i,
  },
  {
    queryPattern: /^(authority|officer|office|अधिकारी|कार्यालय)$/i,
    fieldLabelPattern: /authority|officer|office|department/i,
    letterFallbackPattern: /To,\s*\n(?:The\s+)?([^\n]+)/i,
  },
];

function makeSelection(
  letter: string,
  start: number,
  length: number
): LetterSelection {
  const end = start + length;
  return {
    start,
    end,
    selectedText: letter.slice(start, end),
    beforeText: letter.slice(Math.max(0, start - 600), start),
    afterText: letter.slice(end, Math.min(letter.length, end + 600)),
  };
}

/**
 * Finds the best text span in the letter for a "change [field]" voice command.
 */
export function findFieldSelectionInLetter(
  letter: string,
  fields: CaseField[],
  fieldQuery: string
): LetterSelection | null {
  if (!letter.trim()) return null;
  const query = fieldQuery.trim();
  const lowerQuery = query.toLowerCase();

  // 1. Direct match against collected case fields (by label or alias)
  const alias = FIELD_ALIAS_SPECS.find((spec) => spec.queryPattern.test(query));

  const matchedField =
    fields.find((f) => f.label.toLowerCase().includes(lowerQuery)) ||
    (alias
      ? fields.find((f) => alias.fieldLabelPattern.test(f.label.trim()))
      : undefined);

  if (matchedField && matchedField.value.trim()) {
    const val = matchedField.value.trim();
    const idx = letter.indexOf(val);
    if (idx !== -1) {
      return makeSelection(letter, idx, val.length);
    }
    const valNoDot = val.replace(/\.+$/, '');
    const idxNoDot = letter.indexOf(valNoDot);
    if (idxNoDot !== -1) {
      return makeSelection(letter, idxNoDot, valNoDot.length);
    }
  }

  // 2. Fallback to standard letter sections or bracketed placeholders
  if (alias?.letterFallbackPattern) {
    const m = alias.letterFallbackPattern.exec(letter);
    if (m?.[1]) {
      const span = m[1].trim();
      const idx = letter.indexOf(span, m.index);
      if (idx !== -1) {
        return makeSelection(letter, idx, span.length);
      }
    }
  }

  // 3. Match any [placeholder] containing the spoken field name
  const placeholderRe = /\[[^\]\n]+\]/g;
  let phMatch: RegExpExecArray | null;
  while ((phMatch = placeholderRe.exec(letter)) !== null) {
    if (phMatch[0].toLowerCase().includes(lowerQuery)) {
      return makeSelection(letter, phMatch.index, phMatch[0].length);
    }
  }

  return null;
}
