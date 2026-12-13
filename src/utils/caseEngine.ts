import {
  BehalfContext,
  CaseField,
  CaseState,
  DOC_TYPE_LABELS,
  DocType,
  LANGUAGE_OPTIONS_BY_CODE,
  LanguageCode,
  LetterSource,
} from '../types';
import {
  OFFICE_ROUTING_TABLE,
  PIN_CODE_REQUIRED_FIELD,
  RequiredFieldSpec,
  ResolvedOfficeRouting,
  SUB_DISTRICT_LABEL_PATTERN,
  VILLAGE_WARD_ONLY_FIELD,
  detectDocTypeFromRoutingTable,
  getSubDistrictFieldSpec,
  hasHigherLocationOnly,
  hasPinCodeValue,
  hasSubDistrictValue,
  hasVillageOrWardValue,
  resolveOfficeRouting,
} from '../data/officeRouting';
import {
  InputSource,
  buildLocalizedReadyReply,
  buildTemplateLetter,
  synthesizeFormalIssueSummary,
} from './templates';
import {
  enforceLetterGrounding,
  localizeDateInLetter,
} from './letterGrounding.js';

const PLACEHOLDER_OR_EMPTY_REGEX =
  /^(\[.*\]|unknown|n\/a|na|none|not\s+(provided|given|mentioned|available|known)|—|-)$/i;

export function isFilledFieldValue(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && !PLACEHOLDER_OR_EMPTY_REGEX.test(trimmed);
}

const MARATHI_MARKERS_REGEX =
  /(आहे|आहेत|नाही|माझे|माझं|माझ्या|माझा|तुम्ही|तुमचे|अर्ज|तालुका|जिल्हा|पेन्शन|रेशन|जमिनी|पासून|मिळाले|सांगा|कृपया.*सांगा|ळ|मला|माझी|नाव)/;

const ASSAMESE_SCRIPT_MARKERS_REGEX =
  /([\u09F0\u09F1]|মোৰ|আপোনাৰ|পোৱা\s*নাই|হৈছে|অনুগ্ৰহ|নহয়|অসম|গুৱাহাটী|গাঁও|জিলা|পেনচন|ৰেচন|মাটি|চাউল)/;

const TANGLISH_STRONG_REGEX =
  /\b(en\s+(?:peyar|per|peru|ooru|oor|manaivi|pondatti|veedu|magan|magal|amma|appa|thambi|annan|akka|thangai|pension|ration|card|name)|enathu|ennoda|enakku|enaku|ungalukku|vanakkam|nandri|kidaikala|kidaikkala|kedaikala|kedaikkala|kedikala|kedakkala|kedachiduchu|kidaikavillai|varala|varavillai|varuthu|tharala|kodukkala|kudukala|pannitanga|pannanga|pannunga|pannungalen|irunthu|irundu|irukku|iruku|irukkira|irukira|illai|sollunga|venum|vendum|kudunga|kodunga|maasam|masam|varusham|arisi|thanni|mavattam|vattam|naan|naanga|namma|ippo|eppo|mudiyala|mudiyavillai|poyiduchu|poiduchu|aagiduchu|aiduchu|aachu|aagala|paarunga|anupunga|la\s+irunthu|ah\s+(?:rice|arisi|pension|water|thanni|varala|kidaikala|kedaikala))\b/i;

const TANGLISH_WORDS_REGEX =
  /\b(peyar|peru|manaivi|illa|ooru|gramam|pattai|sambalam|mudiyala|aachu|romba|konjam|mattum|enna|inga|anga|vaanga|ponga|thanga)\b/gi;

const KANGLISH_STRONG_REGEX =
  /\b(nanna\s+(?:hesaru|ooru|mane|hendati|taayi|tande|magan|magal|pension|ration|card)|nimma\s+hesaru|namaskara|siguttilla|sigthilla|sigutilla|baruttilla|barthilla|barutilla|kodtilla|koduttilla|kottilla|bandaagide|bandide|bandilla|dayavittu|madikodi|tingalu|thingalu)\b/i;

const KANGLISH_WORDS_REGEX =
  /\b(nanna|nimma|hesaru|ooru|halli|jille|tingalu|barilla|illa|beku|aagide|ide|madbeku|maadi|heli|kodi|akki|neeru)\b/gi;

const MANGLISH_STRONG_REGEX =
  /\b(ente\s+(?:peru|veeru|veedu|bharya|amma|achan|pension|ration|card)|namaskaram|kittunnilla|kittiyilla|varunnilla|thannilla|dayavayi|parayamo|cheyyamo|vellam|sahayikkanam|apeksha)\b/i;

const MANGLISH_WORDS_REGEX =
  /\b(ente|njan|ningal|peru|illa|venam|aayi|kitti|cheyyanam|masam|vellam|bhoomi)\b/gi;

const GUJARATI_ROMAN_STRONG_REGEX =
  /\b(maru\s+(?:naam|nam)|maro\s+(?:gaam|gaon|jillo)|tamaro|tamaru|nathi\s+(?:maltu|malyu|avtu)|bandh\s+thai\s+gayu|mahina\s+thi|chhe)\b/i;

const GUJARATI_ROMAN_WORDS_REGEX =
  /\b(chhe|nathi|maru|tamaro|gaam|jillo|taluko|mahina|paisa|khedut|loko|chokha|araji)\b/gi;

const PUNJABI_ROMAN_STRONG_REGEX =
  /\b(mera\s+(?:naa|na|pind)|tuhada|saanu|mainu|nahi\s+(?:mil\s+riha|milda)|mahine\s+ton|kirpa\s+karke|sat\s+sri\s+akal|chahida|kardeo)\b/i;

const PUNJABI_ROMAN_WORDS_REGEX =
  /\b(mainu|saanu|tuhada|pind|riha|milda|chahida|ton|karke|naa)\b/gi;

const ODIA_ROMAN_STRONG_REGEX =
  /\b(mora\s+(?:nama|naa)|mo\s+(?:naa|gaon)|mote|miluni|milu\s+nahi|asuni|band\s+heichi|kahantu|karantu|chaula)\b/i;

const ASSAMESE_ROMAN_STRONG_REGEX =
  /\b(mur\s+(?:naam|nam)|mor\s+(?:naam|nam)|apunar|powa\s+nai|pua\s+nai|ahise|mahor\s+pora|onugroho|xohai)\b/i;

const URDU_ROMAN_STRONG_REGEX =
  /\b(darkhwast|guzarish|barahe\s+meherbani|meherbani\s+farma|huzoor|janab|aadaab|alaikum|shukriya|arz\s+hai)\b/i;

const TENGLISH_STRONG_REGEX =
  /\b(naa\s+peru|na\s+peru|naaku|nenu|meeru|mee\s+peru|namaskaram|ravatledu|radam\s+ledu|ivvatledu|cheppandi|cheyandi|kavali|biyyam|neellu|nunchi|nundi|aagipoyindi|apeyyaru|mandalam)\b/i;

const TENGLISH_WORDS_REGEX =
  /\b(ledu|jilla|nelalu|nelala|bhoomi|sahayam|arji)\b/gi;

const BENGLISH_STRONG_REGEX =
  /\b(amar\s+naam|amar\s+nam|amar\s+bari|amake|nomoshkar|paoa\s+jacche\s+na|pachhi\s+na|pacchi\s+na|asche\s+na|bondho\s+hoyeche|bolun|korun|dorkar|sahajjo)\b/i;

const BENGLISH_WORDS_REGEX =
  /\b(taka|chawl|chal|jomi|jela|mash|mas|dhore|apni|apnar|jacche|hoyeche)\b/gi;

const MINGLISH_STRONG_REGEX =
  /\b(majhe\s+naav|maza\s+naav|mazhe\s+nav|maza\s+nav|mazya|majhya|tumche\s+naav|aahe|aahet|nahi\s+milat|yet\s+nahi|band\s+zali|band\s+zhali|mahinyapasun|mahinyanpasun|jilha|amhala)\b/i;

const MINGLISH_WORDS_REGEX =
  /\b(ahe|naav|sanga|mala|tumhi|tumche|havi|havay|krupaya|taluka)\b/gi;

const HINGLISH_STRONG_REGEX =
  /\b(mera\s+naam|mera\s+nam|meri\s+(?:patni|biwi|maa|pension|ration|zameen|jameen)|mere\s+(?:gaon|pati|pita)|namaste|namaskar|kripaya|kripya|chutkula|nahi\s+(?:mil|mila|mili|aa|bana)|nahin\s+(?:mil|mila|mili|aa|bana)|band\s+ho\s+gay[ai]|ruka\s+hua|ruki\s+hui|bol\s+rah[aei]|likh\s+(?:do|dijiye)|bata\s+(?:do|dijiye)|chahiye|madad\s+(?:karo|kijiye))\b/i;

const HINGLISH_MARKERS_REGEX =
  /\b(mera|meri|mere|hamara|hamari|humara|humari|aapka|naam|nahi|nahin|hain|hai|hoon|hu|bol\s+raha|bol\s+rahi|gaon|zila|jila|mahine|mahina|chutkula|namaste|namaskar|kripya|kripaya|paani|pani|bijli|sadak|zameen|jameen|khata|majduri|rashan|chawal|gehu|sarkari|arzi|shikayat|patni|biwi|vidhwa|budhapa|chahiye|kijiye|dijiye|karo|kardo|bataye|batao|boliye|likho|likhiye|raha|rahi|gaya|gayi|mil|mila|mili|bana|kya|kahan|kaise|kyun|band|ruka|ruki)\b/gi;

const ENGLISH_GRAMMAR_REGEX =
  /\b(i|me|my|mine|you|your|it|its|he|she|they|their|we|our|the|is|are|was|were|am|not|have|has|had|been|from|for|with|in|on|at|to|of|this|that|do|did|does|please|help|tell|write|could|would|need|want|stopped|removed|received|denied|pending|lost|broken|missing|wrong|didn't|haven't|hasn't|cannot|can't|don't|won't|hello|hi|hey|sorry|joke|weather|thank|thanks)\b/gi;

export function bcp47ToLanguageCode(tag?: string | null): LanguageCode | null {
  if (!tag || typeof tag !== 'string') return null;
  const prefix = tag.trim().toLowerCase().split(/[-_]/)[0];
  if (
    prefix === 'hi' ||
    prefix === 'en' ||
    prefix === 'ta' ||
    prefix === 'bn' ||
    prefix === 'te' ||
    prefix === 'mr' ||
    prefix === 'kn' ||
    prefix === 'ml' ||
    prefix === 'gu' ||
    prefix === 'pa' ||
    prefix === 'or' ||
    prefix === 'as' ||
    prefix === 'ur'
  ) {
    return prefix;
  }
  return null;
}

/**
 * Detects the spoken/typed language across all 13 supported languages (native scripts
 * as well as Romanized dialects such as Tanglish, Kanglish, Manglish, Hinglish, Minglish,
 * Tenglish, Benglish, Gujarati, Punjabi, Odia, Assamese, and Roman Urdu).
 */
export function detectLanguageFromText(text: string): LanguageCode | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  if (/[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(trimmed)) return 'ur';
  if (/[\u0C80-\u0CFF]/.test(trimmed)) return 'kn';
  if (/[\u0D00-\u0D7F]/.test(trimmed)) return 'ml';
  if (/[\u0A80-\u0AFF]/.test(trimmed)) return 'gu';
  if (/[\u0A00-\u0A7F]/.test(trimmed)) return 'pa';
  if (/[\u0B00-\u0B7F]/.test(trimmed)) return 'or';
  if (/[\u0B80-\u0BFF]/.test(trimmed)) return 'ta';
  if (/[\u0C00-\u0C7F]/.test(trimmed)) return 'te';
  if (/[\u0980-\u09FF]/.test(trimmed)) {
    return ASSAMESE_SCRIPT_MARKERS_REGEX.test(trimmed) ? 'as' : 'bn';
  }
  if (/[\u0900-\u097F]/.test(trimmed)) {
    return MARATHI_MARKERS_REGEX.test(trimmed) ? 'mr' : 'hi';
  }

  // Latin script: check Romanized Indian languages before English civic loanwords
  // Strong phrase matches win over shared single words (e.g. "illa" exists in both Tamil and Kannada).
  if (TANGLISH_STRONG_REGEX.test(trimmed)) return 'ta';
  if (KANGLISH_STRONG_REGEX.test(trimmed)) return 'kn';
  const countDistinct = (re: RegExp) =>
    new Set((trimmed.match(re) || []).map((w) => w.toLowerCase())).size;
  const tanglishWords = countDistinct(TANGLISH_WORDS_REGEX);
  const kanglishWords = countDistinct(KANGLISH_WORDS_REGEX);
  if (tanglishWords >= 2 && tanglishWords >= kanglishWords) return 'ta';
  if (kanglishWords >= 2) return 'kn';

  if (MANGLISH_STRONG_REGEX.test(trimmed)) return 'ml';
  if ((trimmed.match(MANGLISH_WORDS_REGEX) || []).length >= 2) return 'ml';

  if (TENGLISH_STRONG_REGEX.test(trimmed)) return 'te';
  if ((trimmed.match(TENGLISH_WORDS_REGEX) || []).length >= 2) return 'te';

  if (ASSAMESE_ROMAN_STRONG_REGEX.test(trimmed)) return 'as';

  if (BENGLISH_STRONG_REGEX.test(trimmed)) return 'bn';
  if ((trimmed.match(BENGLISH_WORDS_REGEX) || []).length >= 2) return 'bn';

  if (GUJARATI_ROMAN_STRONG_REGEX.test(trimmed)) return 'gu';
  if ((trimmed.match(GUJARATI_ROMAN_WORDS_REGEX) || []).length >= 2) return 'gu';

  if (PUNJABI_ROMAN_STRONG_REGEX.test(trimmed)) return 'pa';
  if ((trimmed.match(PUNJABI_ROMAN_WORDS_REGEX) || []).length >= 2) return 'pa';

  if (ODIA_ROMAN_STRONG_REGEX.test(trimmed)) return 'or';

  if (MINGLISH_STRONG_REGEX.test(trimmed)) return 'mr';
  if ((trimmed.match(MINGLISH_WORDS_REGEX) || []).length >= 2) return 'mr';

  if (URDU_ROMAN_STRONG_REGEX.test(trimmed)) return 'ur';

  if (HINGLISH_STRONG_REGEX.test(trimmed)) return 'hi';
  if ((trimmed.match(HINGLISH_MARKERS_REGEX) || []).length >= 2) return 'hi';

  const englishMatches = trimmed.match(ENGLISH_GRAMMAR_REGEX) || [];
  if (englishMatches.length >= 2) return 'en';
  if (
    englishMatches.length === 1 &&
    /^(hello|hi|hey|joke|weather|help|thanks|thank\s+you)$/i.test(
      trimmed.replace(/[.!?]+$/, '')
    )
  ) {
    return 'en';
  }

  return null;
}

const CIVIC_INTENT_REGEX =
  /pension|पेंशन|पेन्शन|oivuthiyam|ओய்வூதியம்|ஓய்வூதியம்|ration|rashan|राशन|रेशन|arisi|அரிசி|chawal|चावल|biyyam|బియ్యం|land|जमीन|ज़मीन|जमिनी|khasra|khata|patta|pattai|mutation|\brti\b|right\s+to\s+information|सूचना|mgnrega|nrega|मनरेगा|wage|मजदूरी|sambalam|சம்பளம்|pm[\s-]*kisan|पीएम\s*किसान|police|पुलिस|\bfir\b|theft|fraud|consumer|refund|bank|बैंक|passbook|atm|upi|scholarship|छात्रवृत्ति|hospital|अस्पताल|doctor|ayushman|water|पानी|thanni|தண்ணீர்|handpump|road|सड़क|சாலை|electricity|बिजली|மின்சாரம்|drain|नाली|certificate|प्रमाण|grievance|complaint|petition|application|arzi|अर्ज़ी|शिकायत|ரேஷன்|நிலம்|பட்டா|পেনশন|রেশন|জমি|పెన్షన్|రేషన్|భూమి|अर्ज|ಪಿಂಚಣಿ|ಪಡಿತರ|ರೇಷನ್|ಅಕ್ಕಿ|ಭೂಮಿ|ಜಮೀನು|ನೀರು|പെൻഷൻ|റേഷൻ|അരി|ഭൂമി|પેન્શન|રેશન|જમીન|ਪੈਨਸ਼ਨ|ਰਾਸ਼ਨ|ਜ਼ਮੀਨ|ପେନସନ|ରେସନ|ଜମି|পেন্সন|ৰেচন|মাটি|پینشن|پنشن|راشن|زمین|درخواست/i;

const EXPLICIT_OFF_TOPIC_REGEX =
  /\b(joke|jokes|funny|laugh|chutkula|riddle|poem|poetry|story|song|sing|music|weather|temperature|forecast|cricket|football|score|movie|film|recipe|cook|chai\s+recipe|math|calculate|code|python|javascript|horoscope|astrology|trivia|quiz|game|play\s+a\s+game|who\s+are\s+you|how\s+are\s+you|good\s+morning|good\s+night)\b|चुटकुला|जोक|मौसम|कविता|गाना|कहानी|क्रिकेट|फिल्म|रेसिपी|நகைச்சுவை|வானிலை|কৌতুক|আবহাওয়া|జోక్|వాతావరణం|विनोद|हवामान|ಹಾಸ್ಯ|ಹವಾಮಾನ|തമാശ|കാലാവസ്ഥ|ચુટકુલો|હવામાન|ਚੁਟਕਲਾ|ਮੌਸਮ|لطیفہ|موسم/i;

const PURE_GREETING_OR_NOISE_REGEX =
  /^(\.{1,}|…+|\[?silence\]?|\(?silence\)?|hi+|hello+|hey+|namaste|namaskar|namaskara|vanakkam|nomoshkar|namaskaram|aadaab|salam|sat\s+sri\s+akal|नमस्ते|नमस्कार|வணக்கம்|নমস্কার|నమస్కారం|ನಮಸ್ಕಾರ|നമസ്കാരം|નમસ્તે|ਨਮਸਤੇ|ନমସ୍କାର|নমস্কাৰ|آداب|سلام|test|testing|ok|okay|hmm+|uh+|um+)$/i;

/**
 * Identifies silence, empty noise, or non-civic requests (like "tell me a joke")
 * while avoiding false positives when the user is answering a follow-up field.
 */
export function isOffTopicUtterance(
  text: string,
  hasActiveCase: boolean
): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (CIVIC_INTENT_REGEX.test(trimmed)) return false;

  const cleaned = trimmed.replace(/[.,!?।؟]+$/g, '').trim();
  if (!cleaned) return true;

  if (EXPLICIT_OFF_TOPIC_REGEX.test(cleaned)) {
    return true;
  }

  if (!hasActiveCase && PURE_GREETING_OR_NOISE_REGEX.test(cleaned)) {
    return true;
  }

  return false;
}

export function getOffTopicReply(
  lang: LanguageCode,
  isSilence = false,
  inputSource: InputSource = 'voice'
): { text: string; lang: string } {
  const bcp47 = LANGUAGE_OPTIONS_BY_CODE.get(lang)?.bcp47 || 'hi-IN';

  if (isSilence) {
    if (inputSource === 'text') {
      const emptyTextMessages: Record<LanguageCode, string> = {
        hi: 'माफ़ कीजिए, मैं इसे प्रोसेस नहीं कर पाई, कृपया फिर से प्रयास करें।',
        en: "I couldn't process that, please try again.",
        ta: 'மன்னிக்கவும், என்னால் அதைச் செயல்படுத்த முடியவில்லை, தயவுசெய்து மீண்டும் முயற்சிக்கவும்.',
        bn: 'দুঃখিত, আমি এটি প্রক্রিয়া করতে পারিনি, অনুগ্রহ করে আবার চেষ্টা করুন।',
        te: 'క్షమించండి, నేను దాన్ని ప్రాసెస్ చేయలేకపోయాను, దయచేసి మళ్ళీ ప్రయత్నించండి.',
        mr: 'माफ करा, मला ते प्रक्रिया करता आले नाही, कृपया पुन्हा प्रयत्न करा.',
        kn: 'ಕ್ಷಮಿಸಿ, ನನಗೆ ಅದನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ, ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
        ml: 'ക്ഷമിക്കണം, എനിക്ക് അത് പ്രോസസ്സ് ചെയ്യാൻ കഴിഞ്ഞില്ല, ദയവായി വീണ്ടും ശ്രമിക്കുക.',
        gu: 'માફ કરશો, હું તે પ્રોસેસ કરી શક્યો નહીં, કૃપા કરીને ફરી પ્રયાસ કરો.',
        pa: 'ਮਾਫ਼ ਕਰਨਾ, ਮੈਂ ਇਸ ਨੂੰ ਪ੍ਰੋਸੈਸ ਨਹੀਂ ਕਰ ਸਕਿਆ, ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।',
        or: 'କ୍ଷମା କରିବେ, ମୁଁ ଏହା ପ୍ରକ୍ରିୟାକରଣ କରିପାରିଲି ନାହିଁ, ଦୟାକରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।',
        as: 'ক্ষমা কৰিব, মই এইটো প্ৰচেছ কৰিব নোৱাৰিলোঁ, অনুগ্ৰহ কৰি পুনৰ চেষ্টা কৰক।',
        ur: 'معذرت، میں اسے سمجھ نہیں سکا، براہِ کرم دوبارہ کوشش کریں۔',
      };
      return { text: emptyTextMessages[lang] || emptyTextMessages.en, lang: bcp47 };
    }

    const silenceMessages: Record<LanguageCode, string> = {
      hi: 'मुझे आपकी आवाज़ सुनाई नहीं दी। मैं पेंशन, राशन कार्ड, ज़मीन या आरटीआई जैसी सरकारी अर्ज़ियाँ लिखने में मदद करता हूँ। बताइए, आपकी क्या समस्या है?',
      en: "I didn't hear anything clearly. I help write formal petitions for issues like pension, ration card, land records, or RTI. What problem would you like help with?",
      ta: 'எனக்கு எதுவும் தெளிவாகக் கேட்கவில்லை. ஓய்வூதியம், ரேஷன் கார்டு, நில ஆவணங்கள் அல்லது ஆர்டிஐ போன்ற அரசு மனுக்களை எழுத நான் உதவுகிறேன். உங்கள் பிரச்சனை என்ன?',
      bn: 'আমি কিছু শুনতে পাইনি। আমি পেনশন, রেশন কার্ড, জমির নথি বা আরটিআই-এর মতো সরকারি আবেদন লিখতে সাহায্য করি। বলুন, আপনার সমস্যা কী?',
      te: 'నాకు ఏమీ స్పష్టంగా వినిపించలేదు. నేను పెన్షన్, రేషన్ కార్డు, భూమి రికార్డులు లేదా ఆర్టీఐ వంటి ప్రభుత్వ అర్జీలు రాయడంలో సహాయం చేస్తాను. మీ సమస్య ఏమిటి?',
      mr: 'मला तुमचा आवाज ऐकू आला नाही. मी पेन्शन, रेशन कार्ड, जमिनीचे उतारे किंवा आरटीआय यांसारखे सरकारी अर्ज लिहायला मदत करतो. सांगा, तुमची समस्या काय आहे?',
      kn: 'ನನಗೆ ನಿಮ್ಮ ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ಪಿಂಚಣಿ, ರೇಷನ್ ಕಾರ್ಡ್, ಜಮೀನು ಅಥವಾ ಆರ್‌ಟಿಐ ಅರ್ಜಿಗಳನ್ನು ಬರೆಯಲು ನಾನು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ. ನಿಮ್ಮ ಸಮಸ್ಯೆ ಏನು?',
      ml: 'എനിക്ക് നിങ്ങളുടെ ശബ്ദം വ്യക്തമായി കേൾക്കാൻ കഴിഞ്ഞില്ല. പെൻഷൻ, റേഷൻ കാർഡ്, ഭൂമി രേഖകൾ, ആർടിഐ എന്നിവയ്ക്കുള്ള അപേക്ഷകൾ എഴുതാൻ ഞാൻ സഹായിക്കാം. എന്താണ് പ്രശ്നം?',
      gu: 'મને તમારો અવાજ સ્પષ્ટ સંભળાયો નહીં. હું પેન્શન, રેશન કાર્ડ, જમીન કે આરટીઆઈ માટે સરકારી અરજી લખવામાં મદદ કરું છું. તમારી સમસ્યા શું છે?',
      pa: 'ਮੈਨੂੰ ਤੁਹਾਡੀ ਆਵਾਜ਼ ਸਾਫ਼ ਸੁਣਾਈ ਨਹੀਂ ਦਿੱਤੀ। ਮੈਂ ਪੈਨਸ਼ਨ, ਰਾਸ਼ਨ ਕਾਰਡ, ਜ਼ਮੀਨ ਜਾਂ ਆਰਟੀਆਈ ਦੀਆਂ ਅਰਜ਼ੀਆਂ ਲਿਖਣ ਵਿੱਚ ਮਦਦ ਕਰਦਾ ਹਾਂ। ਦੱਸੋ ਤੁਹਾਡੀ ਕੀ ਸਮੱਸਿਆ ਹੈ?',
      or: 'ମୋତେ ଆପଣଙ୍କ ସ୍ୱର ସ୍ପଷ୍ଟ ଶୁଣାଗଲା ନାହିଁ। ମୁଁ ପେନସନ, ରେସନ କାର୍ଡ, ଜମି ବା ଆରଟିଆଇ ଆବେଦନ ଲେଖିବାରେ ସାହାଯ୍ୟ କରେ। ଆପଣଙ୍କ ସମସ୍ୟା କଣ?',
      as: 'মই আপোনাৰ মাত স্পষ্টকৈ শুনা নাপালোঁ। মই পেন্সন, ৰেচন কাৰ্ড, মাটি বা আৰটিআই আবেদন লিখাত সহায় কৰোঁ। আপোনাৰ সমস্যা কি কওক?',
      ur: 'مجھے آپ کی آواز صاف سنائی نہیں دی۔ میں پنشن، راشن کارڈ، زمین یا آر ٹی آئی کی سرکاری درخواستیں لکھنے میں مدد کرتا ہوں۔ بتائیے آپ کا مسئلہ کیا ہے؟',
    };
    return { text: silenceMessages[lang] || silenceMessages.en, lang: bcp47 };
  }

  const offTopicMessages: Record<LanguageCode, string> = {
    hi: 'मैं केवल सरकारी अर्ज़ियाँ लिखने में मदद करता हूँ — जैसे पेंशन, राशन कार्ड, ज़मीन, मनरेगा या आरटीआई। बताइए, आपकी क्या समस्या है जिसके लिए अर्ज़ी लिखनी है?',
    en: 'I help write formal government petitions for issues like pension, ration card, land records, or RTI. What civic problem can I help you write an application for?',
    ta: 'ஓய்வூதியம், ரேஷன் கார்டு, நில ஆவணங்கள் அல்லது ஆர்டிஐ போன்ற அரசு மனுக்களை எழுத மட்டுமே நான் உதவுகிறேன். எந்தப் பிரச்சனைக்கு மனு எழுத வேண்டும்?',
    bn: 'আমি পেনশন, রেশন কার্ড, জমির নথি বা আরটিআই-এর মতো সরকারি আবেদন লিখতে সাহায্য করি। আপনার কোন সমস্যার জন্য আবেদন লিখব?',
    te: 'నేను పెన్షన్, రేషన్ కార్డు, భూమి రికార్డులు లేదా ఆర్టీఐ వంటి ప్రభుత్వ అర్జీలు రాయడంలో సహాయం చేస్తాను. మీ ఏ సమస్య కోసం అర్జీ రాయాలి?',
    mr: 'मी पेन्शन, रेशन कार्ड, जमिनीचे कागदपत्र किंवा आरटीआय यांसारखे सरकारी अर्ज लिहायला मदत करतो. तुम्हाला कोणत्या समस्येसाठी अर्ज लिहायचा आहे?',
    kn: 'ಪಿಂಚಣಿ, ರೇಷನ್ ಕಾರ್ಡ್, ಜಮೀನು ದಾಖಲೆ ಅಥವಾ ಆರ್‌ಟಿಐ ನಂತಹ ಸರ್ಕಾರಿ ಅರ್ಜಿಗಳನ್ನು ಬರೆಯಲು ಮಾತ್ರ ನಾನು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ. ನಿಮ್ಮ ಯಾವ ಸಮಸ್ಯೆಗೆ ಅರ್ಜಿ ಬರೆಯಬೇಕು?',
    ml: 'പെൻഷൻ, റേഷൻ കാർഡ്, ഭൂമി രേഖകൾ, ആർടിഐ തുടങ്ങിയ സർക്കാർ അപേക്ഷകൾ എഴുതാനാണ് ഞാൻ സഹായിക്കുന്നത്. ഏത് പ്രശ്നത്തിനാണ് അപേക്ഷ വേണ്ടത്?',
    gu: 'હું પેન્શન, રેશન કાર્ડ, જમીન અથવા આરટીઆઈ જેવી સરકારી અરજીઓ લખવામાં મદદ કરું છું. તમારી કઈ સમસ્યા માટે અરજી લખવી છે?',
    pa: 'ਮੈਂ ਪੈਨਸ਼ਨ, ਰਾਸ਼ਨ ਕਾਰਡ, ਜ਼ਮੀਨ ਜਾਂ ਆਰਟੀਆਈ ਵਰਗੀਆਂ ਸਰਕਾਰੀ ਅਰਜ਼ੀਆਂ ਲਿਖਣ ਵਿੱਚ ਮਦਦ ਕਰਦਾ ਹਾਂ। ਤੁਹਾਡੀ ਕਿਸ ਸਮੱਸਿਆ ਲਈ ਅਰਜ਼ੀ ਲਿਖਣੀ ਹੈ?',
    or: 'ମୁଁ ପେନସନ, ରେସନ କାର୍ଡ, ଜମି ବା ଆରଟିଆଇ ଭଳି ସରକାରୀ ଆବେଦନ ଲେଖିବାରେ ସାହାଯ୍ୟ କରେ। ଆପଣଙ୍କ କେଉଁ ସମସ୍ୟା ପାଇଁ ଆବେଦନ ଲେଖିବି?',
    as: 'মই পেন্সন, ৰেচন কাৰ্ড, মাটি বা আৰটিআইৰ দৰে চৰকাৰী আবেদন লিখাত সহায় কৰোঁ। আপোনাৰ কোনটো সমস্যাৰ বাবে আবেদন লিখিব লাগিব?',
    ur: 'میں صرف سرکاری درخواستیں لکھنے میں مدد کرتا ہوں — جیسے پنشن، راشن کارڈ، زمین یا آر ٹی آئی۔ بتائیے آپ کے کس مسئلے کے لیے درخواست لکھنی ہے؟',
  };
  return { text: offTopicMessages[lang] || offTopicMessages.en, lang: bcp47 };
}

const MONTH_NAME_REGEX =
  /\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec|जनवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|अक्टूबर|नवंबर|दिसंबर)\b/i;

export interface SelfCorrectionPair {
  oldValue: string;
  newValue: string;
}

/**
 * Detects explicit user self-corrections such as:
 * - "no, not July, it was June"
 * - "not July, June"
 * - "change July to June"
 * - "instead of July it is June"
 * - "नहीं जुलाई नहीं, जून था"
 */
export function extractSelfCorrections(utterance: string): SelfCorrectionPair[] {
  const text = utterance.trim();
  if (!text) return [];

  const patterns: RegExp[] = [
    /(?:no,?\s*)?not\s+([^,.;!?]+?)[,\s]+(?:it\s+(?:was|is)|actually(?:\s+it\s+(?:was|is))?|make\s+it|use|write)\s+([^,.;!?]+)/i,
    /(?:change|correct|update|replace)\s+(?:the\s+)?([^,.;!?]+?)\s+(?:to|with)\s+([^,.;!?]+)/i,
    /instead\s+of\s+([^,.;!?]+?)[,\s]+(?:it\s+(?:was|is)|use|write|put)?\s*([^,.;!?]+)/i,
    /(?:no,?\s+)not\s+([^,.;!?]+?),\s*([^,.;!?]+)/i,
    /(?:नहीं,?\s*)?([^,।!?]+?)\s+नहीं[,\s]+([^,।!?]+?)(?:\s+(?:था|थी|है|होगा|करो|कर\s+दीजिए))?$/i,
    /([^,।!?]+?)\s+की\s+जगह\s+([^,।!?]+?)(?:\s+(?:था|थी|है|करो|लिखिए))?$/i,
  ];

  const pairs: SelfCorrectionPair[] = [];
  for (const re of patterns) {
    const match = text.match(re);
    if (match && match[1] && match[2]) {
      const oldValue = match[1].trim().replace(/^["']|["']$/g, '');
      const newValue = match[2].trim().replace(/^["']|["']$/g, '').replace(/[.।!?]+$/, '');
      if (
        oldValue.length > 0 &&
        newValue.length > 0 &&
        oldValue.toLowerCase() !== newValue.toLowerCase()
      ) {
        pairs.push({ oldValue, newValue });
        break;
      }
    }
  }
  return pairs;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function canonicalFieldKey(label: string, docType: DocType): string {
  const trimmed = label.trim();
  const lower = trimmed.toLowerCase();

  // Always preserve State and Pin Code as distinct keys so they never collapse into Location
  if (/^(state|राज्य|மாநிலம்|রাজ্য|రాష్ట్రం)$/i.test(lower)) {
    return 'loc:state';
  }
  if (/^(pin\s*code|pincode|पिन\s*कोड)$/i.test(lower)) {
    return 'loc:pincode';
  }

  const rule = OFFICE_ROUTING_TABLE[docType];
  if (rule) {
    for (const req of rule.requiredFields) {
      if (req.labelPattern.test(trimmed)) {
        // Preserve distinct Village/Taluk/Block/District/State sub-labels under location
        if (req.key === 'location') {
          if (/^(village|ward|gram|गाँव|ग्राम|கிராமம்|ஊர்|গ্রাম|గ్రామం)$/i.test(lower)) {
            return 'loc:village';
          }
          if (SUB_DISTRICT_LABEL_PATTERN.test(lower)) {
            return 'loc:subdistrict';
          }
          if (/^(district|जिला|ज़िला|जिल्हा|மாவட்டம்|জেলা|జిల్లా)$/i.test(lower)) {
            return 'loc:district';
          }
          if (/^(address|पता)$/i.test(lower)) {
            return 'loc:address';
          }
          return 'loc:location';
        }
        return req.key;
      }
    }
  }
  return lower.replace(/[^a-z0-9\u0600-\u06FF\u0900-\u0dff]+/g, '_');
}

export function applySelfCorrectionsToFields(
  fields: CaseField[],
  corrections: SelfCorrectionPair[]
): CaseField[] {
  if (corrections.length === 0) return fields;
  const next = fields.map((f) => ({ ...f }));

  for (const { oldValue, newValue } of corrections) {
    const oldRe = new RegExp(escapeRegExp(oldValue), 'i');
    let updated = false;

    for (let i = 0; i < next.length; i += 1) {
      if (oldRe.test(next[i].value)) {
        next[i] = {
          ...next[i],
          value: next[i].value.replace(oldRe, newValue).trim(),
        };
        updated = true;
      }
    }

    // If oldValue didn't literally appear yet, match month corrections to Last Paid / Date field
    if (!updated && MONTH_NAME_REGEX.test(newValue)) {
      const newRe = new RegExp(escapeRegExp(newValue), 'i');
      const dateIdx = next.findIndex((f) =>
        /last\s*paid|last\s*payment|since|month|date/i.test(f.label)
      );
      if (dateIdx !== -1 && !newRe.test(next[dateIdx].value)) {
        next[dateIdx] = { ...next[dateIdx], value: newValue };
      }
    }
  }

  return next;
}

export function applySelfCorrectionsToLetter(
  letter: string,
  corrections: SelfCorrectionPair[]
): string {
  if (!letter || corrections.length === 0) return letter;
  let updated = letter;
  for (const { oldValue, newValue } of corrections) {
    if (oldValue.length < 2) continue;
    const re = new RegExp(escapeRegExp(oldValue), 'gi');
    updated = updated.replace(re, newValue);
  }
  return updated;
}

/**
 * Merges incoming fields into existing fields, replacing matching canonical keys
 * in-place so self-corrections update the field instead of adding duplicates,
 * while preserving every distinct location part (Village, Taluk/Block, District, State).
 */
export function mergeCaseFields(
  existingFields: CaseField[],
  incomingFields: CaseField[],
  docType: DocType,
  latestUserUtterance = ''
): CaseField[] {
  const corrections = extractSelfCorrections(latestUserUtterance);
  const correctedExisting = applySelfCorrectionsToFields(
    existingFields,
    corrections
  );
  const correctedIncoming = applySelfCorrectionsToFields(
    incomingFields,
    corrections
  );

  const byKey = new Map<string, CaseField>();
  const keyOrder: string[] = [];

  const upsert = (field: CaseField) => {
    const label = field.label?.trim();
    const value = field.value?.trim();
    if (!label || !value) return;
    const key = canonicalFieldKey(label, docType);
    if (!byKey.has(key)) {
      keyOrder.push(key);
    }
    byKey.set(key, { label, value });
  };

  for (const f of correctedExisting) upsert(f);
  for (const f of correctedIncoming) upsert(f);

  // Drop redundant generic loc:location only if structured parts already cover its exact text
  const hasStructuredLoc =
    byKey.has('loc:village') || byKey.has('loc:subdistrict') || byKey.has('loc:district');
  if (hasStructuredLoc && byKey.has('loc:location')) {
    const genericVal = byKey.get('loc:location')!.value.toLowerCase();
    const structuredVals = [
      byKey.get('loc:village')?.value,
      byKey.get('loc:subdistrict')?.value,
      byKey.get('loc:district')?.value,
      byKey.get('loc:state')?.value,
    ]
      .filter(Boolean)
      .map((v) => v!.toLowerCase());
    if (structuredVals.some((sv) => sv === genericVal || genericVal.includes(sv))) {
      byKey.delete('loc:location');
    }
  }

  return keyOrder.map((k) => byKey.get(k)!).filter(Boolean);
}

const INDIAN_STATES_AND_UTS: Array<{ pattern: RegExp; canonical: string }> = [
  { pattern: /\b(tamil\s*nadu|tamilnadu)\b|தமிழ்நாடு/i, canonical: 'Tamil Nadu' },
  { pattern: /\b(andhra\s*pradesh)\b|ఆంధ్రప్రదేశ్/i, canonical: 'Andhra Pradesh' },
  { pattern: /\b(arunachal\s*pradesh)\b/i, canonical: 'Arunachal Pradesh' },
  { pattern: /\b(himachal\s*pradesh)\b/i, canonical: 'Himachal Pradesh' },
  { pattern: /\b(madhya\s*pradesh)\b/i, canonical: 'Madhya Pradesh' },
  { pattern: /\b(uttar\s*pradesh)\b|उत्तर\s*प्रदेश/i, canonical: 'Uttar Pradesh' },
  { pattern: /\b(west\s*bengal)\b|পশ্চিমবঙ্গ/i, canonical: 'West Bengal' },
  { pattern: /\b(jammu\s*(?:and|&)\s*kashmir)\b/i, canonical: 'Jammu and Kashmir' },
  { pattern: /\b(andaman\s*(?:and|&)\s*nicobar(?:\s*islands)?)\b/i, canonical: 'Andaman and Nicobar Islands' },
  { pattern: /\b(dadra\s*(?:and|&)\s*nagar\s*haveli)\b/i, canonical: 'Dadra and Nagar Haveli and Daman and Diu' },
  { pattern: /\b(assam)\b/i, canonical: 'Assam' },
  { pattern: /\b(bihar)\b|बिहार/i, canonical: 'Bihar' },
  { pattern: /\b(chhattisgarh)\b/i, canonical: 'Chhattisgarh' },
  { pattern: /\b(goa)\b/i, canonical: 'Goa' },
  { pattern: /\b(gujarat)\b/i, canonical: 'Gujarat' },
  { pattern: /\b(haryana)\b/i, canonical: 'Haryana' },
  { pattern: /\b(jharkhand)\b/i, canonical: 'Jharkhand' },
  { pattern: /\b(karnataka)\b|ಕರ್ನಾಟಕ/i, canonical: 'Karnataka' },
  { pattern: /\b(kerala)\b/i, canonical: 'Kerala' },
  { pattern: /\b(maharashtra)\b|महाराष्ट्र/i, canonical: 'Maharashtra' },
  { pattern: /\b(manipur)\b/i, canonical: 'Manipur' },
  { pattern: /\b(meghalaya)\b/i, canonical: 'Meghalaya' },
  { pattern: /\b(mizoram)\b/i, canonical: 'Mizoram' },
  { pattern: /\b(nagaland)\b/i, canonical: 'Nagaland' },
  { pattern: /\b(odisha|orissa)\b/i, canonical: 'Odisha' },
  { pattern: /\b(punjab)\b/i, canonical: 'Punjab' },
  { pattern: /\b(rajasthan)\b/i, canonical: 'Rajasthan' },
  { pattern: /\b(sikkim)\b/i, canonical: 'Sikkim' },
  { pattern: /\b(telangana)\b|తెలంగాణ/i, canonical: 'Telangana' },
  { pattern: /\b(tripura)\b/i, canonical: 'Tripura' },
  { pattern: /\b(uttarakhand)\b/i, canonical: 'Uttarakhand' },
  { pattern: /\b(new\s+delhi|delhi)\b|दिल्ली/i, canonical: 'Delhi' },
  { pattern: /\b(puducherry|pondicherry)\b|புதுச்சேரி/i, canonical: 'Puducherry' },
  { pattern: /\b(chandigarh)\b/i, canonical: 'Chandigarh' },
  { pattern: /\b(ladakh)\b/i, canonical: 'Ladakh' },
  { pattern: /\b(lakshadweep)\b/i, canonical: 'Lakshadweep' },
];

const NON_NAME_WORDS = new Set([
  'from',
  'a',
  'an',
  'the',
  'not',
  'calling',
  'writing',
  'facing',
  'having',
  'suffering',
  'unable',
  'getting',
  'receiving',
  'seeking',
  'applying',
  'asking',
  'reporting',
  'complaining',
  'pensioner',
  'farmer',
  'student',
  'resident',
  'widow',
  'here',
  'speaking',
  'in',
  'at',
  'on',
  'very',
  'so',
  'really',
  'living',
  'staying',
]);

function cleanExtractedName(raw: string): string {
  const cut = raw
    .split(
      /[,.;!?।\n]|\b(?:from|of|in|at|and|or|hai|hain|hu|hoon|aahe|ahe|irukku|vanakkam|village|ooru|gramam|taluk|taluka|block|tehsil|mandal|district|state|my|en|mera|meri|naa|amar|majhe|nanna|ente|maru|mora|mur|mor|chhe)\b|\s+(?:என்|எனக்கு|நான்|கிராமம்|மாவட்டம்|मेरा|मेरी|मैं|गाँव|जिला|माझं|माझे|माझा|मी|నా|আমার|ನನ್ನ|ಹಳ್ಳಿ|ಜಿಲ್ಲೆ|എന്റെ|മാറു|મારું|ਮੇਰਾ|ମୋର|মোৰ|میرا|ہے|ہوں|है|हूँ|आहे|आहेत)(?=\s|$)/i
    )[0]
    .replace(/\s+(है|हूँ|आहे|आहेत|என்|எனக்கு|நான்|ہے|ہوں)$/i, '')
    .trim();
  const words = cut.split(/\s+/).filter(Boolean);
  if (words.length === 0 || words.length > 4) return '';
  if (NON_NAME_WORDS.has(words[0].toLowerCase())) return '';
  if (cut.length < 2) return '';
  return cut;
}

function cleanLocationToken(raw: string): string {
  return raw
    .replace(/^[,.\s:-]+|[,.\s:-]+$/g, '')
    .replace(/^(?:in|of|at|from|the|village|taluk|taluka|block|tehsil|mandal|district|dist|state)\s+/i, '')
    .replace(/\s+(?:hai|hain|aahe|irukku|la|se|mein|me|il|chhe|ahe|hai)$/i, '')
    .trim();
}

function extractNameFromUtterance(text: string): string | null {
  const namePatterns: RegExp[] = [
    /(?:my\s+name\s+is|i\s+am|i'm|this\s+is|myself|name\s+is|applicant\s+name\s*[:=-]?|name\s*[:=-])\s+([A-Za-z\u0600-\u06FF\u0900-\u0DFF][A-Za-z\u0600-\u06FF\u0900-\u0DFF.\s]{1,45})/i,
    /(?:enathu\s+peyar|ennoda\s+peyar|ennoda\s+peru|en\s+peyar|en\s+peru|en\s+per)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0B80-\u0BFF.\s]{2,45})/i,
    /(?:என்\s*பெயர்|பெயர்)(?:\s*[:=-]\s*|\s+)([\u0B80-\u0BFFa-zA-Z.\s]{2,45})/,
    /(?:nanna\s+hesaru|ನನ್ನ\s+ಹೆಸರು)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0C80-\u0CFF.\s]{2,45})/i,
    /(?:ente\s+peru|എന്റെ\s+പേര്)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0D00-\u0D7F.\s]{2,45})/i,
    /(?:maru\s+naam|maru\s+nam|મારું\s+નામ)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0A80-\u0AFF.\s]{2,45})/i,
    /(?:mera\s+naa|mera\s+na|ਮੇਰਾ\s+ਨਾਮ)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0A00-\u0A7F.\s]{2,45})/i,
    /(?:mora\s+nama|mo\s+naa|ମୋର\s+ନାମ|ମୋ\s+ନାଁ)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0B00-\u0B7F.\s]{2,45})/i,
    /(?:mur\s+naam|mor\s+nam|মোৰ\s+নাম)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0980-\u09FF.\s]{2,45})/i,
    /(?:میرا\s+نام|نام)(?:\s*[:=-]\s*|\s+)([\u0600-\u06FFa-zA-Z.\s]{2,45})/,
    /(?:mera\s+naam|mera\s+nam|मेरा\s+नाम|मैं)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0900-\u097F.\s]{2,45})/i,
    /(?:majhe\s+naav|maza\s+naav|mazhe\s+nav|maza\s+nav|माझे\s+नाव|माझं\s+नाव|माझा\s+नाव|मी)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0900-\u097F.\s]{2,45})/i,
    /(?:naa\s+peru|na\s+peru|నా\s+పేరు)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0C00-\u0C7F.\s]{2,45})/i,
    /(?:amar\s+naam|amar\s+nam|আমার\s+নাম)(?:\s*[:=-]\s*|\s+)([A-Za-z\u0980-\u09FF.\s]{2,45})/i,
  ];

  for (const re of namePatterns) {
    const match = text.match(re);
    if (match?.[1]) {
      const cleaned = cleanExtractedName(match[1]);
      if (cleaned) return cleaned;
    }
  }
  return null;
}

function extractLocationFieldsFromUtterance(
  text: string,
  currentlyAskedField?: RequiredFieldSpec
): CaseField[] {
  const locFields: CaseField[] = [];
  const wordSeq = '[A-Za-z\\u0600-\\u06FF\\u0900-\\u0DFF][A-Za-z\\u0600-\\u06FF\\u0900-\\u0DFF.-]*(?:\\s+[A-Za-z\\u0600-\\u06FF\\u0900-\\u0DFF][A-Za-z\\u0600-\\u06FF\\u0900-\\u0DFF.-]*){0,2}';
  const locWord =
    '(?!(?:village|ward|taluk|taluka|block|tehsil|mandal|district|dist|state|pincode|pin)\\b)[A-Za-z\\u0600-\\u06FF\\u0900-\\u0DFF][A-Za-z\\u0600-\\u06FF\\u0900-\\u0DFF.-]*';
  const wordSeqBefore = `${locWord}(?:\\s+${locWord}){0,2}`;

  // 1. Ward
  const wardMatch = text.match(
    /(?:ward\s*(?:no\.?|number)?|वार्ड(?:\s*संख्या)?|வார்டு|ವಾರ್ಡ್|വാർഡ്|વોર્ડ|ਵਾਰਡ|ୱାର୍ଡ|ৱাৰ্ড|وارڈ)\s*[:=-]?\s*([A-Za-z0-9\u0600-\u06FF\u0900-\u0DFF-]{1,12})/i
  );
  if (wardMatch?.[1]) {
    locFields.push({ label: 'Ward', value: wardMatch[1].trim() });
  }

  // 2. Village (supports both "Village Kovilpatti" and "Kovilpatti village" / "en ooru Kovilpatti")
  const villageAfter = text.match(
    new RegExp(
      `(?:^|[,.;\\n]\\s*|\\b(?:from|in|at|of|my|en|mera|naa|amar|majhe|nanna|ente|maru|mora|mur)\\s+)(${wordSeq})\\s+(?:village|gramam|gaon|halli|gaam|pind|gaa|gaaon|ग्राम|गाँव|गांँव|கிராமம்|গ্রাম|గ్రామం|ಗ್ರಾಮ|ಹಳ್ಳಿ|ഗ്രാമം|ગામ|ਪਿੰਡ|ଗାଁ|গাঁও|گاؤں)\\b`,
      'i'
    )
  );
  const villageBefore = text.match(
    new RegExp(
      `(?:\\b(?:village|gramam|en\\s+ooru|nanna\\s+ooru|ooru|gaon|gram|halli|gaam|pind)\\b|गाँव|गांँव|ग्राम|கிராமம்|ஊர்|গ্রাম|గ్రామం|ಗ್ರಾಮ|ಹಳ್ಳಿ|ഗ്രാമം|ગામ|ਪਿੰਡ|ଗାଁ|গাঁও|گاؤں)\\s*(?:[:=-]|\\bis\\b)?\\s*(${wordSeqBefore})`,
      'i'
    )
  );
  const rawVillage = villageAfter?.[1] || villageBefore?.[1];
  if (rawVillage) {
    const cleaned = cleanLocationToken(rawVillage);
    if (cleaned && !/^(is|name|my|from|in|at|of)$/i.test(cleaned)) {
      locFields.push({ label: 'Village', value: cleaned });
    }
  }

  // 3. Sub-district: Taluk / Taluka / Block / Tehsil / Mandal / Vattam
  const subDistSpecs: Array<{ label: string; kwPattern: string }> = [
    { label: 'Taluk', kwPattern: 'taluk|taluka|taaluku|taluko|vattam|வட்டம்|தாலுகா|தாலுக்கா|तालुका|ತಾಲೂಕು|താലൂക്ക്|તાલુકો' },
    { label: 'Tehsil', kwPattern: 'tehsil|तहसील|ਤਹਿਸੀਲ|تحصیل' },
    { label: 'Mandal', kwPattern: 'mandal|mandalam|మండలం|मंडल' },
    { label: 'Block', kwPattern: 'block|ब्लॉक|प्रखंड|ব্লক|ବ୍ଲକ|ব্লক|بلاک' },
  ];

  for (const spec of subDistSpecs) {
    const afterRe = new RegExp(
      `(?:^|[,.;\\n]\\s*|\\b(?:from|in|at|of)\\s+)(${wordSeq})\\s+(?:${spec.kwPattern})(?=$|[,.;\\s\\n])`,
      'i'
    );
    const beforeRe = new RegExp(
      `(?:${spec.kwPattern})\\s*(?:[:=-]|\\bis\\b)?\\s*(${wordSeqBefore})`,
      'i'
    );
    const mAfter = text.match(afterRe);
    const mBefore = text.match(beforeRe);
    const rawSub = mAfter?.[1] || mBefore?.[1];
    if (rawSub) {
      const cleaned = cleanLocationToken(rawSub);
      if (cleaned && !/^(is|of|in|at|from)$/i.test(cleaned)) {
        locFields.push({ label: spec.label, value: cleaned });
        break;
      }
    }
  }

  // 4. District (supports both "District Virudhunagar" and "Virudhunagar district")
  const distAfter = text.match(
    new RegExp(
      `(?:^|[,.;\\n]\\s*|\\b(?:from|in|at|of)\\s+)(${wordSeq})\\s+(?:district|dist\\.?|jila|zila|jilha|jille|jillo|mavattam|மாவட்டம்|जिला|ज़िला|जिल्हा|জেলা|జిల్లా|ಜಿಲ್ಲೆ|ജില്ല|જિલ્લો|ਜ਼ਿਲ੍ਹਾ|ଜିଲ୍ଲା|জিলা|ضلع)(?=$|[,.;\\s\\n])`,
      'i'
    )
  );
  const distBefore = text.match(
    new RegExp(
      `(?:\\b(?:district|dist\\.?|jila|zila|jilha|jille|jillo|mavattam)\\b|மாவட்டம்|जिला|ज़िला|जिल्हा|জেলা|జిల్లా|ಜಿಲ್ಲೆ|ജില്ല|જિલ્લો|ਜ਼ਿਲ੍ਹਾ|ଜିଲ୍ଲା|জিলা|ضلع)\\s*(?:[:=-]|\\bis\\b)?\\s*(${wordSeqBefore})`,
      'i'
    )
  );
  const rawDist = distAfter?.[1] || distBefore?.[1];
  if (rawDist) {
    const cleaned = cleanLocationToken(rawDist);
    if (cleaned && !/^(is|of|in|at|from)$/i.test(cleaned)) {
      locFields.push({ label: 'District', value: cleaned });
    }
  }

  // 5. State (known Indian states/UTs OR explicit "State <Name>" / "<Name> state")
  let matchedState: string | null = null;
  for (const entry of INDIAN_STATES_AND_UTS) {
    if (entry.pattern.test(text)) {
      matchedState = entry.canonical;
      break;
    }
  }
  if (!matchedState) {
    const stateExplicit = text.match(
      new RegExp(
        `(?:\\bstate\\b|राज्य|மாநிலம்)\\s*(?:[:=-]|\\bis\\b)?\\s*(${wordSeqBefore})`,
        'i'
      )
    );
    if (stateExplicit?.[1]) {
      const cleaned = cleanLocationToken(stateExplicit[1]);
      if (cleaned) matchedState = cleaned;
    }
  }
  if (matchedState) {
    locFields.push({ label: 'State', value: matchedState });
  }

  // 6. Pin code (labeled on any turn, or standalone 6-digit PIN when PIN code was just asked)
  const labeledPinMatch = text.match(
    /(?:pin\s*(?:code)?|pincode|postal\s*code|पिन\s*कोड|அஞ்சல்\s*குறியீடு|பின்\s*கோட்|পিন\s*কোড|పిన్\s*కోడ్|ಪಿನ್\s*ಕೋಡ್|പിൻ\s*കോഡ്|પિન\s*કોડ|ਪਿੰਨ\s*ਕੋਡ|ପିନ୍\s*କୋଡ୍|পিন\s*ক’ড|پن\s*کوڈ)\s*(?:is|[:=-])?\s*([1-9]\d{2}\s?\d{3})\b/i
  );
  if (labeledPinMatch?.[1]) {
    locFields.push({ label: 'PIN Code', value: labeledPinMatch[1].replace(/\s+/g, '') });
  } else if (currentlyAskedField?.key === 'pin_code') {
    const standalonePinMatch = text.match(/\b([1-9]\d{2}\s?\d{3})\b/);
    if (standalonePinMatch?.[1]) {
      locFields.push({ label: 'PIN Code', value: standalonePinMatch[1].replace(/\s+/g, '') });
    }
  }

  // 7. Comma-separated multi-part location answer when Location was just asked
  const hasAnyCoreLoc = locFields.some((f) =>
    /^(Village|Ward|Taluk|Block|Tehsil|Mandal|District)$/i.test(f.label)
  );
  if (currentlyAskedField?.key === 'location') {
    const rawParts = text
      .split(/[,/]+/)
      .map((p) => cleanLocationToken(p))
      .filter(
        (p) =>
          p.length > 0 &&
          p.toLowerCase() !== (matchedState || '').toLowerCase() &&
          !/^(?:pin\s*(?:code)?\s*[:=-]?\s*)?[1-9]\d{2}\s?\d{3}$/i.test(p)
      );

    if (!hasAnyCoreLoc) {
      if (rawParts.length >= 3) {
        locFields.unshift(
          { label: 'Village', value: rawParts[0] },
          { label: 'Taluk / Block', value: rawParts[1] },
          { label: 'District', value: rawParts[2] }
        );
      } else if (rawParts.length === 2) {
        locFields.unshift(
          { label: 'Village', value: rawParts[0] },
          { label: 'District', value: rawParts[1] }
        );
      } else if (rawParts.length === 1 && !matchedState) {
        const singleVal = rawParts[0];
        const isWard = /\bward\b|வார்டு|वार्ड|ವಾರ್ಡ್|వార్డు|ওয়ার্ড/i.test(singleVal);
        locFields.push({ label: isWard ? 'Ward' : 'Village', value: singleVal });
      }
    } else if (rawParts.length >= 2) {
      // Fill any unlabeled Village / District parts in mixed replies like "Kovilpatti, Sattur taluk, Virudhunagar, Tamil Nadu"
      const extractedVals = new Set(locFields.map((f) => f.value.toLowerCase()));
      const unlabeledParts = rawParts.filter(
        (p) =>
          !/\b(village|ward|taluk|taluka|block|tehsil|mandal|district|dist|state|pin)\b/i.test(p) &&
          !extractedVals.has(p.toLowerCase())
      );
      if (
        unlabeledParts.length > 0 &&
        !locFields.some((f) => f.label === 'Village' || f.label === 'Ward')
      ) {
        locFields.unshift({ label: 'Village', value: unlabeledParts.shift()! });
      }
      if (
        unlabeledParts.length > 0 &&
        !locFields.some((f) => f.label === 'District')
      ) {
        locFields.push({ label: 'District', value: unlabeledParts[unlabeledParts.length - 1] });
      }
    }
  } else if (currentlyAskedField?.key === 'sub_district') {
    const alreadyHasSub = locFields.some((f) =>
      SUB_DISTRICT_LABEL_PATTERN.test(f.label)
    );
    if (!alreadyHasSub) {
      const cleanedSub = text
        .replace(/^(?:my\s+(?:taluk|taluka|block|tehsil|mandal|anchal)\s+is|it\s+is|it's|in|from|at|under|मेरा\s+(?:ब्लॉक|प्रखंड|तहसील|तालुका)|என்\s+(?:வட்டம்|தாலுகா)|ನನ್ನ\s+ತಾಲೂಕು)\s*[:=-]?\s*/i, '')
        .replace(/\s+(?:taluk|taluka|block|tehsil|mandal|anchal|ब्लॉक|प्रखंड|तहसील|तालुका|வட்டம்|தாலுகா|ತಾಲೂಕು|hai|hain|aahe|irukku|है|हैं)[.!?।]*$/i, '')
        .replace(/[.!?।,]+$/g, '')
        .trim();
      if (cleanedSub && cleanedSub.length <= 60) {
        locFields.push({ label: currentlyAskedField.label, value: cleanedSub });
      }
    }
  } else if (!hasAnyCoreLoc) {
    const fromMatch = text.match(/\bfrom\s+([A-Z][a-z]+(?:,\s*[A-Z][a-z]+)?)/);
    if (fromMatch?.[1]) {
      let locVal = fromMatch[1].trim();
      if (matchedState) {
        locVal = locVal
          .replace(new RegExp(`,\\s*${escapeRegExp(matchedState)}$`, 'i'), '')
          .trim();
      }
      if (locVal && locVal.toLowerCase() !== (matchedState || '').toLowerCase()) {
        locFields.push({ label: 'Location', value: locVal });
      }
    }
  }

  return locFields;
}

function looksLikeShortStandaloneName(text: string): boolean {
  const cleaned = text.trim();
  if (!cleaned || cleaned.length > 50) return false;
  if (/[?!]|\d/.test(cleaned)) return false;
  const words = cleaned.split(/\s+/);
  if (words.length === 0 || words.length > 4) return false;
  if (
    /\b(pension|ration|card|rice|water|road|bank|police|hospital|village|taluk|block|district|state|stopped|removed|received|kidaikala|varala|pannitanga|nahi|mila|band)\b/i.test(
      cleaned
    )
  ) {
    return false;
  }
  return true;
}

/**
 * Extracts structured details directly from a citizen's utterance when Gemini is unavailable
 * (or to supplement AI fields so names and multi-part locations are never lost).
 */
export function extractOfflineFieldsFromUtterance(
  utterance: string,
  docType: DocType,
  existingFields: CaseField[],
  currentlyAskedField?: RequiredFieldSpec
): CaseField[] {
  const text = utterance.trim();
  if (!text) return [];

  const corrections = extractSelfCorrections(text);
  if (corrections.length > 0) {
    // Self-correction updates existing fields in place via applySelfCorrectionsToFields;
    // only create a new field if no existing field matched and a specific field was just asked.
    const { oldValue, newValue } = corrections[0];
    const oldRe = new RegExp(escapeRegExp(oldValue), 'i');
    const matchedExisting = existingFields.some((f) => oldRe.test(f.value));
    if (!matchedExisting && currentlyAskedField) {
      return [{ label: currentlyAskedField.label, value: newValue }];
    }
    return [];
  }

  const extracted: CaseField[] = [];

  // 1. Name extraction (multilingual + romanized)
  const extractedName = extractNameFromUtterance(text);
  if (extractedName) {
    extracted.push({ label: 'Name', value: extractedName });
  }

  // 2. Multi-part Location extraction (Village, Ward, Taluk/Block/Tehsil/Mandal, District, State, Pin Code)
  const locFields = extractLocationFieldsFromUtterance(text, currentlyAskedField);
  extracted.push(...locFields);

  // 3. Pension / Scheme / Ration / Land / Job Card IDs (never confuse a 6-digit PIN code with an ID)
  const extractedPinValues = new Set(
    locFields
      .filter((f) => PIN_CODE_REQUIRED_FIELD.labelPattern.test(f.label.trim()))
      .map((f) => f.value.trim())
  );
  if (currentlyAskedField?.key !== 'pin_code') {
    const idCandidates = [
      ...text.matchAll(
        /\b([A-Z]{2,5}[-/][A-Z0-9]{2,6}[-/][A-Z0-9]{2,8}|[A-Z]{2,5}[-/]\d{4,12}|[A-Z]{2,4}\d{4,10}|\d{5,14})\b/g
      ),
    ];
    const idMatch = idCandidates.find((m) => !extractedPinValues.has(m[1]));
    if (idMatch?.[1]) {
      if (docType === 'pension_complaint') {
        extracted.push({ label: 'Pension ID', value: idMatch[1] });
      } else if (docType === 'ration_card_request') {
        extracted.push({ label: 'Ration Card / Application Ref', value: idMatch[1] });
      } else if (docType === 'wage_complaint') {
        extracted.push({ label: 'Job Card / Work Reference', value: idMatch[1] });
      } else if (docType === 'scholarship_appeal') {
        extracted.push({ label: 'Scholarship Application ID', value: idMatch[1] });
      } else if (docType === 'land_record_correction') {
        extracted.push({ label: 'Khata / Khasra / Plot No.', value: idMatch[1] });
      }
    }
  }

  // Land Khata / Khasra / Survey / Patta numbers (can be shorter numbers like "45/2" or "102")
  if (docType === 'land_record_correction') {
    const landRefMatch = text.match(
      /\b(?:khata|khasra|survey|plot|patta|gat)\s*(?:no\.?|number|num)?\s*[:#=-]?\s*([A-Za-z0-9/-]{1,18})/i
    );
    if (landRefMatch?.[1] && !extracted.some((f) => /khata|khasra|survey|patta/i.test(f.label))) {
      extracted.push({ label: 'Khata / Khasra / Plot No.', value: landRefMatch[1].trim() });
    }
  }

  // 4. Month / Year extraction (for Last Paid / Incident Date)
  const monthMatch = text.match(
    /\b((?:january|february|march|april|may|june|july|august|september|october|november|december|जनवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|अक्टूबर|नवंबर|दिसंबर)(?:\s+\d{4})?)\b/i
  );
  if (monthMatch?.[1]) {
    if (docType === 'pension_complaint') {
      extracted.push({ label: 'Last Paid Month', value: monthMatch[1].trim() });
    } else if (docType === 'police_complaint') {
      extracted.push({ label: 'Incident Date', value: monthMatch[1].trim() });
    }
  }

  // 5. Direct answer to the currently asked missing field (never store raw words for issue/location blobs!)
  if (currentlyAskedField) {
    const alreadyExtractedThis = extracted.some((f) =>
      currentlyAskedField.labelPattern.test(f.label)
    );
    if (!alreadyExtractedThis) {
      if (currentlyAskedField.key === 'name') {
        if (looksLikeShortStandaloneName(text)) {
          extracted.push({ label: currentlyAskedField.label, value: text });
        }
      } else if (
        currentlyAskedField.key === 'issue' ||
        currentlyAskedField.key === 'information_sought'
      ) {
        const formalIssue = synthesizeFormalIssueSummary(docType, text, [
          ...existingFields,
          ...extracted,
        ]);
        if (formalIssue) {
          extracted.push({
            label: currentlyAskedField.label,
            value: formalIssue,
          });
        }
      } else if (
        currentlyAskedField.key !== 'location' &&
        currentlyAskedField.key !== 'sub_district' &&
        currentlyAskedField.key !== 'pin_code' &&
        text.length <= 120
      ) {
        extracted.push({
          label: currentlyAskedField.label,
          value: text,
        });
      }
    }
  }

  // 6. Synthesize a formal English issue summary when possible (NEVER store raw user words!)
  const hasExistingIssue = existingFields.some((f) =>
    /issue|problem|information|details/i.test(f.label)
  );
  const extractedIssue = extracted.some((f) =>
    /issue|problem|information|details/i.test(f.label)
  );
  if (!hasExistingIssue && !extractedIssue) {
    const formalIssue = synthesizeFormalIssueSummary(docType, text, [
      ...existingFields,
      ...extracted,
    ]);
    if (formalIssue) {
      extracted.push({
        label: docType === 'rti_application' ? 'Information Requested' : 'Problem Details',
        value: formalIssue,
      });
    }
  }

  return extracted;
}

export function resolveRoutedAuthority(
  docType: DocType,
  fields: CaseField[],
  aiAuthority?: string,
  extraTexts: string[] = []
): { authority: string; officeReason: string; routing: ResolvedOfficeRouting } {
  const routing = resolveOfficeRouting(docType, fields, extraTexts);

  if (routing.mode === 'state_specific') {
    return {
      authority: routing.authoritySummary,
      officeReason: routing.reason,
      routing,
    };
  }

  // Generic state: if no structured location field yet, preserve trailing location suffix from AI authority
  let authority = routing.authoritySummary;
  if (
    authority === routing.officerDesignation &&
    aiAuthority &&
    aiAuthority.includes(',')
  ) {
    const aiParts = aiAuthority
      .split(',')
      .slice(1)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !/^\[.*\]$/.test(s));
    if (aiParts.length > 0) {
      authority = `${routing.officerDesignation}, ${aiParts.join(', ')}`;
    }
  }

  return {
    authority,
    officeReason: routing.reason,
    routing,
  };
}

export function getMissingRequiredFields(
  docType: DocType,
  fields: CaseField[],
  extraTexts: string[] = []
): RequiredFieldSpec[] {
  const rule = OFFICE_ROUTING_TABLE[docType] || OFFICE_ROUTING_TABLE.public_grievance;
  const missing: RequiredFieldSpec[] = [];

  for (const req of rule.requiredFields) {
    if (req.key === 'location') {
      // Location is ONLY filled when village/ward is given — NOT just district/taluk
      if (!hasVillageOrWardValue(fields)) {
        missing.push(hasHigherLocationOnly(fields) ? VILLAGE_WARD_ONLY_FIELD : req);
      }
      continue;
    }

    const filled = fields.some(
      (f) => req.labelPattern.test(f.label.trim()) && isFilledFieldValue(f.value)
    );
    if (!filled) {
      missing.push(req);
    }
  }

  // If state-specific (or level-specific) routing requires Taluk / Block / Tehsil and it is not given yet,
  // ask for it by voice (one question at a time) after Village/Ward.
  const routing = resolveOfficeRouting(docType, fields, extraTexts);
  if (routing.needsSubDistrict && !hasSubDistrictValue(fields)) {
    const subSpec = getSubDistrictFieldSpec(routing.subDistrictTerm);
    const locIdx = missing.findIndex((m) => m.key === 'location');
    const nameIdx = missing.findIndex((m) => m.key === 'name');
    if (locIdx !== -1) {
      missing.splice(locIdx + 1, 0, subSpec);
    } else if (nameIdx !== -1) {
      missing.splice(nameIdx + 1, 0, subSpec);
    } else {
      missing.unshift(subSpec);
    }
  }

  // Require PIN Code before marking Ready to sign (asked one question at a time after village/ward & sub-district)
  if (!hasPinCodeValue(fields)) {
    const subIdx = missing.findIndex((m) => m.key === 'sub_district');
    const locIdx = missing.findIndex((m) => m.key === 'location');
    const nameIdx = missing.findIndex((m) => m.key === 'name');
    if (subIdx !== -1) {
      missing.splice(subIdx + 1, 0, PIN_CODE_REQUIRED_FIELD);
    } else if (locIdx !== -1) {
      missing.splice(locIdx + 1, 0, PIN_CODE_REQUIRED_FIELD);
    } else if (nameIdx !== -1) {
      missing.splice(nameIdx + 1, 0, PIN_CODE_REQUIRED_FIELD);
    } else {
      missing.push(PIN_CODE_REQUIRED_FIELD);
    }
  }

  return missing;
}

export function getValidationBreakdown(
  caseState: CaseState | null,
  extraTexts: string[] = []
): {
  requiredTotal: number;
  requiredFilled: string[];
  requiredMissing: string[];
  officeReason: string;
  routing: ResolvedOfficeRouting | null;
} {
  if (!caseState) {
    return {
      requiredTotal: 0,
      requiredFilled: [],
      requiredMissing: [],
      officeReason: 'Waiting to detect petition type from your voice or message.',
      routing: null,
    };
  }
  const rule =
    OFFICE_ROUTING_TABLE[caseState.doc_type] ||
    OFFICE_ROUTING_TABLE.public_grievance;
  const routing = resolveOfficeRouting(
    caseState.doc_type,
    caseState.fields,
    extraTexts
  );
  const requiredFilled: string[] = [];
  const requiredMissing: string[] = [];

  for (const req of rule.requiredFields) {
    if (req.key === 'location') {
      if (hasVillageOrWardValue(caseState.fields)) {
        requiredFilled.push(req.label);
      } else {
        requiredMissing.push(
          hasHigherLocationOnly(caseState.fields)
            ? VILLAGE_WARD_ONLY_FIELD.label
            : req.label
        );
      }
      continue;
    }

    const matched = caseState.fields.some(
      (f) => req.labelPattern.test(f.label.trim()) && isFilledFieldValue(f.value)
    );
    if (matched) {
      requiredFilled.push(req.label);
    } else {
      requiredMissing.push(req.label);
    }
  }

  if (routing.needsSubDistrict) {
    const subSpec = getSubDistrictFieldSpec(routing.subDistrictTerm);
    if (hasSubDistrictValue(caseState.fields)) {
      requiredFilled.push(subSpec.label);
    } else {
      requiredMissing.push(subSpec.label);
    }
  }

  if (hasPinCodeValue(caseState.fields)) {
    requiredFilled.push(PIN_CODE_REQUIRED_FIELD.label);
  } else {
    requiredMissing.push(PIN_CODE_REQUIRED_FIELD.label);
  }

  return {
    requiredTotal:
      rule.requiredFields.length + (routing.needsSubDistrict ? 1 : 0) + 1,
    requiredFilled,
    requiredMissing,
    officeReason: routing.reason || caseState.officeReason || rule.officeReason,
    routing,
  };
}

export interface NormalizedTurnResult {
  caseState: CaseState;
  replyText: string;
  replyLanguage: string;
}

function buildLocalizedCorrectionAck(
  lang: LanguageCode,
  oldValue: string,
  newValue: string
): string {
  const byLang: Record<LanguageCode, string> = {
    hi: `ठीक है, मैंने "${oldValue}" को बदलकर "${newValue}" कर दिया है।`,
    en: `Got it, I updated "${oldValue}" to "${newValue}".`,
    ta: `சரி, "${oldValue}" என்பதை "${newValue}" என மாற்றியுள்ளேன்.`,
    bn: `ঠিক আছে, আমি "${oldValue}" পরিবর্তন করে "${newValue}" করেছি।`,
    te: `సరే, "${oldValue}" ను "${newValue}" గా మార్చాను.`,
    mr: `ठीक आहे, मी "${oldValue}" बदलून "${newValue}" केले आहे.`,
    kn: `ಸರಿ, ನಾನು "${oldValue}" ಅನ್ನು "${newValue}" ಗೆ ಬದಲಾಯಿಸಿದ್ದೇನೆ.`,
    ml: `ശരി, ഞാൻ "${oldValue}" എന്നത് "${newValue}" ആക്കി മാറ്റിയിട്ടുണ്ട്.`,
    gu: `બરાબર, મેં "${oldValue}" ને બદલીને "${newValue}" કર્યું છે.`,
    pa: `ਠੀਕ ਹੈ, ਮੈਂ "${oldValue}" ਨੂੰ ਬਦਲ ਕੇ "${newValue}" ਕਰ ਦਿੱਤਾ ਹੈ।`,
    or: `ଠିକ୍ ଅଛି, ମୁଁ "${oldValue}" କୁ ବଦଳାଇ "${newValue}" କରିଦେଇଛି।`,
    as: `ঠিক আছে, মই "${oldValue}" সলনি কৰি "${newValue}" কৰিলোঁ।`,
    ur: `ٹھیک ہے، میں نے "${oldValue}" کو بدل کر "${newValue}" کر دیا ہے۔`,
  };
  return byLang[lang] || byLang.en;
}

const RELATION_LOCALIZED: Record<string, Record<LanguageCode, string>> = {
  father: {
    en: 'father', hi: 'पिताजी', ta: 'அப்பா', bn: 'বাবা', te: 'నాన్న', mr: 'वडील',
    kn: 'ತಂದೆ', ml: 'അച്ഛൻ', gu: 'પિતા', pa: 'ਪਿਤਾ ਜੀ', or: 'ବାପା', as: 'দেউতা', ur: 'والد',
  },
  mother: {
    en: 'mother', hi: 'माँ', ta: 'அம்மா', bn: 'মা', te: 'అమ్మ', mr: 'आई',
    kn: 'ತಾಯಿ', ml: 'അമ്മ', gu: 'માતા', pa: 'ਮਾਤਾ ਜੀ', or: 'ମା', as: 'মা', ur: 'والدہ',
  },
  grandfather: {
    en: 'grandfather', hi: 'दादाजी', ta: 'தாத்தா', bn: 'দাদু', te: 'తాతయ్య', mr: 'आजोबा',
    kn: 'ತಾತ', ml: 'മുത്തച്ഛൻ', gu: 'દાદા', pa: 'ਦਾਦਾ ਜੀ', or: 'ଜେଜେବାପା', as: 'ককা', ur: 'دادا',
  },
  grandmother: {
    en: 'grandmother', hi: 'दादीजी', ta: 'பாட்டி', bn: 'ঠাকুমা', te: 'అమ్మమ్మ', mr: 'आजी',
    kn: 'ಅಜ್ಜಿ', ml: 'മുത്തശ്ശി', gu: 'દાદી', pa: 'ਦਾਦੀ ਜੀ', or: 'ଜେଜେମା', as: 'আইতা', ur: 'دادی',
  },
  husband: {
    en: 'husband', hi: 'पति', ta: 'கணவர்', bn: 'স্বামী', te: 'భర్త', mr: 'पती',
    kn: 'ಗಂಡ', ml: 'ഭർത്താവ്', gu: 'પતિ', pa: 'ਪਤੀ', or: 'ସ୍ୱামী', as: 'স্বামী', ur: 'شوہر',
  },
  wife: {
    en: 'wife', hi: 'पत्नी', ta: 'மனைவி', bn: 'স্ত্রী', te: 'భార్య', mr: 'पत्नी',
    kn: 'ಹೆಂಡತಿ', ml: 'ഭാര്യ', gu: 'પત્ની', pa: 'ਪਤਨੀ', or: 'ସ୍ତ୍ରୀ', as: 'পত্নী', ur: 'بیوی',
  },
  son: {
    en: 'son', hi: 'बेटा', ta: 'மகன்', bn: 'ছেলে', te: 'కొడుకు', mr: 'मुलगा',
    kn: 'ಮಗ', ml: 'മകൻ', gu: 'પુત્ર', pa: 'ਪੁੱਤਰ', or: 'ପୁଅ', as: 'পুত্ৰ', ur: 'بیٹا',
  },
  daughter: {
    en: 'daughter', hi: 'बेटी', ta: 'மகள்', bn: 'মেয়ে', te: 'కూతురు', mr: 'मुलगी',
    kn: 'ಮಗಳು', ml: 'മകൾ', gu: 'પુત્રી', pa: 'ਧੀ', or: 'ଝିଅ', as: 'কন্যা', ur: 'بیٹی',
  },
  brother: {
    en: 'brother', hi: 'भाई', ta: 'சகோதரர்', bn: 'ভাই', te: 'సోదరుడు', mr: 'भाऊ',
    kn: 'ಸಹೋದರ', ml: 'സഹോദരൻ', gu: 'ભાઈ', pa: 'ਭਰਾ', or: 'ଭାଇ', as: 'ভাই', ur: 'بھائی',
  },
  sister: {
    en: 'sister', hi: 'बहन', ta: 'சகோதரி', bn: 'বোন', te: 'సోదరి', mr: 'बहीण',
    kn: 'ಸಹೋದರಿ', ml: 'സഹോദരി', gu: 'બહેન', pa: 'ਭੈਣ', or: 'ଭଉଣୀ', as: 'ভনী', ur: 'بہن',
  },
  uncle: {
    en: 'uncle', hi: 'चाचा', ta: 'மாமா', bn: 'কাকা', te: 'బాబాయి', mr: 'काका',
    kn: 'ಚಿಕ್ಕಪ್ಪ', ml: 'അമ്മാവൻ', gu: 'કાકા', pa: 'ਚਾਚਾ ਜੀ', or: 'ଦାଦା', as: 'খুৰা', ur: 'چچا',
  },
  aunt: {
    en: 'aunt', hi: 'चाची', ta: 'அத்தை', bn: 'কাকিমা', te: 'పిన్ని', mr: 'काकू',
    kn: 'ಚಿಕ್ಕಮ್ಮ', ml: 'അമ്മായി', gu: 'કાકી', pa: 'ਚਾਚੀ ਜੀ', or: 'ଖୁଡ଼ି', as: 'খুৰী', ur: 'چچی',
  },
  friend: {
    en: 'friend', hi: 'दोस्त', ta: 'நண்பர்', bn: 'বন্ধু', te: 'స్నేహితుడు', mr: 'मित्र',
    kn: 'ಸ್ನೇಹಿತ', ml: 'സുഹൃത്ത്', gu: 'મિત્ર', pa: 'ਦੋਸਤ', or: 'ବନ୍ଧু', as: 'বন্ধু', ur: 'دوست',
  },
  neighbor: {
    en: 'neighbor', hi: 'पड़ोसी', ta: 'அண்டை வீட்டார்', bn: 'প্রতিবেশী', te: 'పొరుగువారు', mr: 'शेजारी',
    kn: 'ನೆರೆಯವರು', ml: 'അയൽവാസി', gu: 'પાડોશી', pa: 'ਗੁਆਂਢੀ', or: 'ପଡ଼ୋଶୀ', as: 'চুবুৰীয়া', ur: 'پڑوسی',
  },
};

const THIRD_PARTY_RELATION_PATTERNS: Array<{ relation: string; regex: RegExp }> = [
  { relation: 'grandfather', regex: /\b(?:grandfather|grandpa|dada\s*ji|dadaji|dada|nana\s*ji|nanaji|thatha)\b|दादा(?:जी)?|नाना(?:जी)?|தாத்தா|দাদু|తాతయ్య|आजोबा|ತಾತ|മുത്തച്ഛൻ|દાદા|ਦਾਦਾ|دادا/i },
  { relation: 'grandmother', regex: /\b(?:grandmother|grandma|dadi\s*ji|dadiji|dadi|nani\s*ji|naniji|paatti|patti)\b|दादी(?:जी)?|नानी(?:जी)?|பாட்டி|ঠাকুমা|అమ్మమ్మ|आजी|ಅಜ್ಜಿ|മുത്തശ്ശി|દાદી|ਦਾਦੀ|دادی/i },
  { relation: 'father', regex: /\b(?:father|dad|papa|pita\s*ji|pitaji|pita|appa|baba|tande|achan|vadil)\b|पिता(?:जी)?|पापा|அப்பா|বাবা|నాన్న|वडील|वडिलां|ತಂದೆ|അച്ഛൻ|પિતા|ਪਿਤਾ|ବାପା|দেউতা|والد/i },
  { relation: 'mother', regex: /\b(?:mother|mom|mum|maa|mata\s*ji|mataji|mummy|amma|aai|thayi)\b|माँ|मां|मम्मी|माता(?:जी)?|அம்மா|মা|అమ్మ|आई|ತಾಯಿ|അമ്മ|માતા|ਮਾਤਾ|ମା|والدہ/i },
  { relation: 'husband', regex: /\b(?:husband|pati|kanavar|ganda)\b|पति|கணவர்|স্বামী|భర్త|पती|ಗಂಡ|ഭർത്താവ്|પતિ|ਪਤੀ|ସ୍ୱামী|شوہر/i },
  { relation: 'wife', regex: /\b(?:wife|spouse|patni|biwi|manaivi|pondatti|hendathi|bharya)\b|पत्नी|बीवी|மனைவி|স্ত্রী|భార్య|ಹೆಂಡತಿ|ഭാര്യ|પત્ની|ਪਤਨੀ|ସ୍ତ୍ରୀ|بیوی/i },
  { relation: 'son', regex: /\b(?:son|beta|magan|makan)\b|बेटा|बेटे|மகன்|ছেলে|కొడుకు|मुलगा|ಮಗ|മകൻ|પુત્ર|ਪੁੱਤਰ|ପୁଅ|بیٹا/i },
  { relation: 'daughter', regex: /\b(?:daughter|beti|magal|makal)\b|बेटी|மகள்|মেয়ে|కూతురు|मुलगी|ಮಗಳು|മകൾ|પુત્રી|ਧੀ|ଝିଅ|بیٹی/i },
  { relation: 'brother', regex: /\b(?:brother|bhai|annan|thambi)\b|भाई|சகோதரர்|ভাই|సోదరుడు|भाऊ|ಸಹೋದರ|സഹോദരൻ|ભાઈ|ਭਰਾ|ଭାଇ|بھائی/i },
  { relation: 'sister', regex: /\b(?:sister|behen|bahan|akka|thangai)\b|बहन|சகோதரி|বোন|సోదరి|बहीण|ಸಹೋದರಿ|സഹോദരി|બહેન|ਭੈਣ|ଭଉଣୀ|بہن/i },
  { relation: 'uncle', regex: /\b(?:uncle|chacha|mama|tau)\b|चाचा|मामा|மாமா|কাকা|బాబాయి|काका|چچا/i },
  { relation: 'aunt', regex: /\b(?:aunt|aunty|chachi|mami|bua)\b|चाची|मामी|அத்தை|কাকিমা|పిన్ని|काकू|چچی/i },
  { relation: 'friend', regex: /\b(?:friend|dost)\b|दोस्त|मित्र|நண்பர்|বন্ধু|స్నేహితుడు|دوست/i },
  { relation: 'neighbor', regex: /\b(?:neighbor|neighbour|padosi)\b|पड़ोसी|پڑوسی/i },
];

const RATION_MEMBER_ENTRY_REGEX =
  /(?:name|naam|peyar|peru|hesaru|नाम|பெயர்|নাম|పేరు|ಹೆಸರು)\s+(?:was\s+|has\s+been\s+|is\s+)?(?:removed|deleted|cut|missing|dropped|not\s+added|to\s+be\s+added|add|include|ration\s+card\s+la\s+irunthu\s+remove|हटा|कट|जोड़|நீக்க|சேர்க்க)|(?:remove|delete|add|include|cut|हटा|जोड़|நீக்க|சேர்க்க).{0,35}(?:wife|spouse|son|daughter|mother|father|husband|member|पत्नी|बीवी|मनेवि|மனைவி).{0,25}(?:name|naam|peyar|ration|card|राशन|ரேஷன்)/i;

const THIRD_PARTY_CONTEXT_REGEX =
  /(?:(?:for|on\s+behalf\s+of|writing\s+for|applying\s+for)\s+(?:my|our)\s+(?:father|mother|dad|mom|grandfather|grandmother|husband|wife|son|daughter|brother|sister|uncle|aunt|friend|neighbor|neighbour))|(?:my\s+(?:father|mother|dad|mom|grandfather|grandmother|husband|son|daughter|brother|sister|uncle|aunt|friend|neighbor|neighbour)(?:\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)?(?:'s|\s+has|\s+is|\s+was|\s+didn't|\s+hasn't|\s+haven't|\s+did\s+not|\s+has\s+not|\s+pension|\s+ration|\s+land|\s+bank|\s+wage|\s+scholarship|\s+hospital|\s+police|\s+rti))|(?:my\s+wife(?:'s)?\s+(?:pension|widow\s+pension|bank|scholarship|wage|mgnrega|land|hospital|police|rti))|(?:(?:mere|meri|मेरे|मेरी)\s+(?:pita\s*ji|pitaji|pita|papa|maa|mummy|mata\s*ji|dada\s*ji|dadi\s*ji|pati|beta|beti|bhai|behen|पिताजी|पिता|पापा|माँ|मां|मम्मी|माताजी|दादाजी|दादीजी|पति|बेटा|बेटे|बेटी|भाई|बहन)\s*(?:ki|ka|ke|ko|की|का|के|को|के\s+लिए))|(?:(?:en|ennoda|என்)\s+(?:appa|amma|thatha|paatti|அப்பா|அம்மா|தாத்தா|பாட்டி)(?:vin|vukku|ku|'s|\s+pension|\s+ration|வின்|வுக்கு)?)|(?:माझ्या\s+(?:वडिलां|आई)|আমার\s+(?:বাবার|মায়ের)|నా\s+(?:నాన్న|అమ్మ)|ನನ್ನ\s+(?:ತಂದೆಯ|ತಾಯಿಯ)|എന്റെ\s+(?:അച്ഛന്റെ|അമ്മയുടെ)|મારા\s+(?:પિતા|માતા)|ਮੇਰੇ\s+(?:ਪਿਤਾ|ਮਾਤਾ)|میرے\s+(?:والد|والدہ))/i;

const BENEFICIARY_NAMED_REGEX =
  /(?:(?:my\s+)?(?:father|mother|grandfather|grandmother|husband|wife|son|daughter|brother|sister|uncle|aunt|friend|neighbor|neighbour)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})(?:'s|\b))|(?:(?:his|her)\s+name\s+is\s+([A-Za-z\u0600-\u06FF\u0900-\u0DFF.\s]{2,40}))/i;

export function detectThirdPartyBeneficiary(
  utterance: string
): { relation: string; beneficiaryName?: string } | null {
  const text = utterance.trim();
  if (!text) return null;

  // Do NOT treat household ration-card member addition/removal ("my wife's name was removed from our ration card")
  // as writing a petition on behalf of a third party.
  if (RATION_MEMBER_ENTRY_REGEX.test(text) && !/\b(?:on\s+behalf\s+of|writing\s+for)\b/i.test(text)) {
    return null;
  }

  if (!THIRD_PARTY_CONTEXT_REGEX.test(text)) {
    return null;
  }

  let matchedRelation: string | null = null;
  for (const item of THIRD_PARTY_RELATION_PATTERNS) {
    if (item.regex.test(text)) {
      matchedRelation = item.relation;
      break;
    }
  }
  if (!matchedRelation) return null;

  let beneficiaryName: string | undefined;
  const namedMatch = text.match(BENEFICIARY_NAMED_REGEX);
  const rawBeneficiary = namedMatch?.[1] || namedMatch?.[2];
  if (rawBeneficiary) {
    const cleaned = cleanExtractedName(rawBeneficiary);
    if (
      cleaned &&
      !/^(pension|ration|card|land|bank|wage|scholarship|hospital|police|rti|old|widow|disability|has|is|was|did|not)$/i.test(
        cleaned.split(/\s+/)[0] || ''
      )
    ) {
      beneficiaryName = cleaned;
    }
  }

  return { relation: matchedRelation, beneficiaryName };
}

export function parseBehalfChoice(
  utterance: string,
  relation: string,
  requireExplicitPhrase = false
): { choice: 'from_user' | 'from_beneficiary'; namedPerson?: string } | null {
  const text = utterance.trim();
  if (!text) return null;

  const relEntry = THIRD_PARTY_RELATION_PATTERNS.find((r) => r.relation === relation);

  const explicitFromUser =
    /\b(?:from\s+me|from\s+myself|in\s+my\s+name|on\s+my\s+behalf|my\s+own\s+name|i\s+am\s+the\s+applicant|write\s+(?:it\s+)?from\s+me)\b|मेरी\s*ओर\s*से|मेरे\s*नाम\s*से|என்\s*பெயரில்|আমার\s*পক্ষ\s*থেকে|నా\s*పేరుతో|माझ्या\s*नावाने|ನನ್ನ\s*ಹೆಸರಿನಲ್ಲಿ|എന്റെ\s*പേരിൽ|મારા\s*નામે|ਮੇਰੇ\s*ਨਾਂ|میری\s*طرف\s*سے/i;

  const shortFromUser =
    /^(?:me|myself|mine|i|from\s+me|my\s+side|my\s+name|मैं|मेरा|मेरी|என்|நான்)(?:[\s,.:-]+.*)?$/i;

  const explicitFromBeneficiary =
    /\b(?:from\s+(?:my\s+)?(?:father|mother|dad|mom|grandfather|grandmother|husband|wife|son|daughter|brother|sister|uncle|aunt|friend|neighbor|neighbour|him|her)|in\s+(?:my\s+)?(?:father'?s?|mother'?s?|grandfather'?s?|grandmother'?s?|husband'?s?|wife'?s?|son'?s?|daughter'?s?|brother'?s?|sister'?s?|his|her)\s+name|write\s+(?:it\s+)?from\s+(?:my\s+)?(?:father|mother|him|her))\b|(?:पिताजी|पिता|पापा|माँ|मां|दादाजी|दादीजी|पति|पत्नी|बेटा|बेटी|भाई|बहन|उनकी|उनके)\s*(?:की\s*ओर\s*से|के\s*नाम\s*से|की\s*तरफ\s*से)|(?:அப்பா|அம்மா|தாத்தா|பாட்டி|கணவர்|மனைவி)(?:வின்)?\s*பெயரில்/i;

  let choice: 'from_user' | 'from_beneficiary' | null = null;

  if (explicitFromBeneficiary.test(text)) {
    choice = 'from_beneficiary';
  } else if (explicitFromUser.test(text)) {
    choice = 'from_user';
  } else if (!requireExplicitPhrase) {
    if (
      relEntry?.regex.test(text) ||
      /^(?:him|her|his|his\s+name|her\s+name|from\s+him|from\s+her|पिताजी|पिता|पापा|माँ|मां|அப்பா|அம்மா)(?:[\s,.:-]+.*)?$/i.test(
        text
      )
    ) {
      choice = 'from_beneficiary';
    } else if (shortFromUser.test(text)) {
      choice = 'from_user';
    }
  }

  if (!choice) return null;

  let namedPerson: string | undefined;
  const extractedDirect = extractNameFromUtterance(text);
  if (extractedDirect) {
    namedPerson = extractedDirect;
  } else {
    const hisHerName = text.match(
      /(?:(?:his|her|father'?s?|mother'?s?)\s+name\s+is|(?:from\s+)?(?:my\s+)?(?:father|mother|grandfather|grandmother|husband|wife|son|daughter|brother|sister|uncle|aunt|me|myself)(?:,|\s+named|\s+is)?)\s+([A-Za-z\u0600-\u06FF\u0900-\u0DFF][A-Za-z\u0600-\u06FF\u0900-\u0DFF.\s]{1,40})/i
    );
    if (hisHerName?.[1]) {
      const cleaned = cleanExtractedName(hisHerName[1]);
      if (
        cleaned &&
        !/^(father|mother|grandfather|grandmother|husband|wife|son|daughter|brother|sister|uncle|aunt|me|myself|him|her|name|side|behalf|please|letter|application)$/i.test(
          cleaned.split(/\s+/)[0] || ''
        )
      ) {
        namedPerson = cleaned;
      }
    }
  }

  return { choice, namedPerson };
}

export function buildBehalfDisambiguationQuestion(
  relation: string,
  lang: LanguageCode
): string {
  const relWord =
    RELATION_LOCALIZED[relation]?.[lang] ||
    RELATION_LOCALIZED[relation]?.en ||
    relation;

  const byLang: Record<LanguageCode, string> = {
    en: `Is this letter from you or from your ${relWord}?`,
    hi: `क्या यह अर्ज़ी आपकी ओर से है या आपके ${relWord} की ओर से?`,
    ta: `இந்த மனு உங்களிடமிருந்து எழுதப்படுவதா, அல்லது உங்கள் ${relWord} பெயரிலா?`,
    bn: `এই আবেদনটি কি আপনার পক্ষ থেকে, নাকি আপনার ${relWord}-এর পক্ষ থেকে?`,
    te: `ఈ అర్జీ మీ తరఫున రాస్తున్నారా, లేక మీ ${relWord} తరఫున రాస్తున్నారా?`,
    mr: `हा अर्ज तुमच्या नावाने आहे की तुमच्या ${relWord} यांच्या नावाने?`,
    kn: `ಈ ಅರ್ಜಿ ನಿಮ್ಮ ಹೆಸರಿನಲ್ಲಿದೆಯೇ ಅಥವಾ ನಿಮ್ಮ ${relWord} ಹೆಸರಿನಲ್ಲಿದೆಯೇ?`,
    ml: `ഈ അപേക്ഷ നിങ്ങളുടെ പേരിലാണോ അതോ നിങ്ങളുടെ ${relWord} പേരിലാണോ?`,
    gu: `આ અરજી તમારા નામથી છે કે તમારા ${relWord} ના નામથી?`,
    pa: `ਕੀ ਇਹ ਅਰਜ਼ੀ ਤੁਹਾਡੇ ਵੱਲੋਂ ਹੈ ਜਾਂ ਤੁਹਾਡੇ ${relWord} ਵੱਲੋਂ?`,
    or: `ଏହି ଆବେଦନଟି ଆପଣଙ୍କ ପକ୍ଷରୁ ନା ଆପଣଙ୍କ ${relWord} ଙ୍କ ପକ୍ଷରୁ?`,
    as: `এই আবেদনখন আপোনাৰ ফালৰ পৰা নে আপোনাৰ ${relWord}-ৰ ফালৰ পৰা?`,
    ur: `کیا یہ درخواست آپ کی طرف سے ہے یا آپ کے ${relWord} کی طرف سے؟`,
  };
  return byLang[lang] || byLang.en;
}

export function buildBeneficiaryNameQuestion(
  relation: string,
  lang: LanguageCode
): string {
  const relWord =
    RELATION_LOCALIZED[relation]?.[lang] ||
    RELATION_LOCALIZED[relation]?.en ||
    relation;

  const byLang: Record<LanguageCode, string> = {
    en: `What is your ${relWord}'s full name?`,
    hi: `आपके ${relWord} का पूरा नाम क्या है?`,
    ta: `உங்கள் ${relWord} அவர்களின் முழுப் பெயர் என்ன?`,
    bn: `আপনার ${relWord}-এর পুরো নাম কী?`,
    te: `మీ ${relWord} గారి పూర్తి పేరు ఏమిటి?`,
    mr: `तुमच्या ${relWord} यांचे पूर्ण नाव काय आहे?`,
    kn: `ನಿಮ್ಮ ${relWord} ಅವರ ಪೂರ್ಣ ಹೆಸರು ಏನು?`,
    ml: `നിങ്ങളുടെ ${relWord} പേര് എന്താണ്?`,
    gu: `તમારા ${relWord} નું પૂરું નામ શું છે?`,
    pa: `ਤੁਹਾਡੇ ${relWord} ਦਾ ਪੂਰਾ ਨਾਮ ਕੀ ਹੈ?`,
    or: `ଆପଣଙ୍କ ${relWord} ଙ୍କ ପୂରା ନାମ କଣ?`,
    as: `আপোনাৰ ${relWord}-ৰ সম্পূৰ্ণ নাম কি?`,
    ur: `آپ کے ${relWord} کا پورا نام کیا ہے؟`,
  };
  return byLang[lang] || byLang.en;
}

function isNameFieldLabel(label: string): boolean {
  const trimmed = label.trim();
  if (/father|mother|husband|wife|spouse|village|block|district|state|office|bank|scheme|department|authority/i.test(trimmed)) {
    return false;
  }
  return /^(applicant\s*)?(full\s*)?(name|citizen|petitioner|नाम|नाव|ಹೆಸರು|പേര്|નામ|ਨਾਂ|ନାମ|নাম|نام)$/i.test(
    trimmed
  );
}

function alignLetterApplicantName(
  letter: string,
  previousName: string | undefined,
  applicantName: string | undefined
): string {
  if (!letter || !applicantName || !isFilledFieldValue(applicantName)) return letter;
  let updated = letter;

  // Replace generic [Applicant Name] placeholders
  updated = updated.replace(/\[(?:Applicant\s+Name|Your\s+Name|Full\s+Name|Name)\]/gi, applicantName);

  // If the applicant name changed (e.g., speaker -> father), replace old applicant name in opening & sign-off
  if (
    previousName &&
    isFilledFieldValue(previousName) &&
    previousName.toLowerCase() !== applicantName.toLowerCase()
  ) {
    const oldRe = new RegExp(escapeRegExp(previousName), 'gi');
    // Replace in "I, <oldName>," opening
    updated = updated.replace(
      new RegExp(`(\\bI,\\s*)${escapeRegExp(previousName)}\\b`, 'i'),
      `$1${applicantName}`
    );
    // Replace in signature block after "Yours faithfully," / "भवदीय,"
    const signOffIdx = updated.search(/(?:Yours\s+faithfully|भवदीय|भवदीया)/i);
    if (signOffIdx !== -1) {
      const beforeSign = updated.slice(0, signOffIdx);
      const afterSign = updated.slice(signOffIdx).replace(oldRe, applicantName);
      updated = `${beforeSign}${afterSign}`;
    }
  }

  return updated;
}

/**
 * Applies the deterministic Office Routing Table, self-correction field merging,
 * third-party applicant disambiguation, strict required-field validation,
 * post-generation factuality grounding, and 12-type template fallback to any turn
 * (both AI-assisted turns and fully offline turns).
 */
export function buildValidatedCaseTurn(params: {
  latestUserUtterance: string;
  priorCase: CaseState | null;
  selectedLanguages: LanguageCode[];
  todayDate: string;
  userMessages?: string[];
  aiResult?: {
    doc_type?: DocType;
    authority?: string;
    fields?: CaseField[];
    letter?: string;
    reply_to_user?: string;
    reply_language?: string;
    summary_spoken?: string;
  } | null;
  forceTemplate?: boolean;
  preserveAuthority?: boolean;
  letterLanguage?: LanguageCode;
}): NormalizedTurnResult {
  const {
    latestUserUtterance,
    priorCase,
    selectedLanguages,
    todayDate,
    userMessages = [],
    aiResult,
    forceTemplate = false,
    preserveAuthority = false,
    letterLanguage,
  } = params;

  const primaryLang: LanguageCode = selectedLanguages[0] || 'hi';
  const defaultBcp47 = LANGUAGE_OPTIONS_BY_CODE.get(primaryLang)?.bcp47 || 'hi-IN';

  // 1. Determine petition type: use AI understanding if available, otherwise routing table keywords
  const docType: DocType =
    (aiResult?.doc_type && aiResult.doc_type in OFFICE_ROUTING_TABLE
      ? aiResult.doc_type
      : undefined) ||
    priorCase?.doc_type ||
    detectDocTypeFromRoutingTable(latestUserUtterance);

  // 2. Identify if the citizen was answering the single missing field we just asked for
  const priorMissingSpecs = priorCase
    ? getMissingRequiredFields(docType, priorCase.fields, userMessages)
    : [];
  const currentlyAskedField =
    priorCase?.behalfContext?.status === 'pending_choice'
      ? undefined
      : priorMissingSpecs[0];

  // 3. Extract structured fields deterministically + merge AI fields (preserving explicit Name & all location sub-fields)
  const offlineExtracted = extractOfflineFieldsFromUtterance(
    latestUserUtterance,
    docType,
    priorCase?.fields || [],
    currentlyAskedField
  );

  let incomingFields: CaseField[];
  if (aiResult && Array.isArray(aiResult.fields) && aiResult.fields.length > 0) {
    // Supplement AI fields with any explicit Name or structured location details AI might have skipped or collapsed
    const aiHasName = aiResult.fields.some(
      (f) => isNameFieldLabel(f.label) && isFilledFieldValue(f.value)
    );
    const supplements = offlineExtracted.filter((f) => {
      if (f.label === 'Name' && !aiHasName) return true;
      if (/^(Village|Ward|Taluk|Block|Tehsil|Mandal|District|State|Pin Code)$/i.test(f.label)) {
        const key = canonicalFieldKey(f.label, docType);
        return !aiResult.fields!.some(
          (af) => canonicalFieldKey(af.label, docType) === key && isFilledFieldValue(af.value)
        );
      }
      return false;
    });
    incomingFields = [...aiResult.fields, ...supplements];
  } else {
    incomingFields = offlineExtracted;
  }

  let mergedFields = mergeCaseFields(
    priorCase?.fields || [],
    incomingFields,
    docType,
    latestUserUtterance
  );

  // 3b. Writing-for-someone-else applicant disambiguation (ask ONCE and set applicant Name to match)
  let behalfContext: BehalfContext | undefined = priorCase?.behalfContext
    ? { ...priorCase.behalfContext }
    : undefined;
  let shouldAskBehalfNow = false;
  let swappedOutName: string | undefined;

  const getApplicantNameField = (fields: CaseField[]) =>
    fields.find((f) => isNameFieldLabel(f.label) && isFilledFieldValue(f.value));

  const setApplicantNameField = (fields: CaseField[], nextName: string | null): CaseField[] => {
    const withoutName = fields.filter((f) => !isNameFieldLabel(f.label));
    if (nextName && isFilledFieldValue(nextName)) {
      return [{ label: 'Name', value: nextName.trim() }, ...withoutName];
    }
    return withoutName;
  };

  if (behalfContext?.status === 'pending_choice') {
    const parsedChoice = parseBehalfChoice(
      latestUserUtterance,
      behalfContext.relation,
      false
    );
    const currentName = getApplicantNameField(mergedFields)?.value;

    if (parsedChoice?.choice === 'from_beneficiary') {
      behalfContext.status = 'from_beneficiary';
      if (parsedChoice.namedPerson) {
        behalfContext.beneficiaryName = parsedChoice.namedPerson;
      }
      const targetName = behalfContext.beneficiaryName;
      if (targetName) {
        if (currentName && currentName.toLowerCase() !== targetName.toLowerCase()) {
          behalfContext.speakerName = behalfContext.speakerName || currentName;
          swappedOutName = currentName;
        }
        mergedFields = setApplicantNameField(mergedFields, targetName);
      } else {
        // We only had the speaker's name (or nothing) — clear Name so we ask for the relative's name
        if (currentName) {
          behalfContext.speakerName = behalfContext.speakerName || currentName;
          swappedOutName = currentName;
        }
        mergedFields = setApplicantNameField(mergedFields, null);
      }
    } else if (parsedChoice?.choice === 'from_user') {
      behalfContext.status = 'from_user';
      if (parsedChoice.namedPerson) {
        behalfContext.speakerName = parsedChoice.namedPerson;
      }
      const targetName = behalfContext.speakerName;
      if (targetName) {
        if (currentName && currentName.toLowerCase() !== targetName.toLowerCase()) {
          behalfContext.beneficiaryName = behalfContext.beneficiaryName || currentName;
          swappedOutName = currentName;
        }
        mergedFields = setApplicantNameField(mergedFields, targetName);
      } else if (
        currentName &&
        behalfContext.beneficiaryName &&
        currentName.toLowerCase() === behalfContext.beneficiaryName.toLowerCase()
      ) {
        swappedOutName = currentName;
        mergedFields = setApplicantNameField(mergedFields, null);
      }
    } else {
      // User moved on without explicitly choosing — never ask a second time
      behalfContext.status = 'from_user';
    }
  } else if (!behalfContext?.askedOnce) {
    const detectedThirdParty = detectThirdPartyBeneficiary(latestUserUtterance);
    if (detectedThirdParty) {
      const currentName = getApplicantNameField(mergedFields)?.value;
      const inlineChoice = parseBehalfChoice(
        latestUserUtterance,
        detectedThirdParty.relation,
        true
      );
      const speakerName =
        currentName &&
        currentName.toLowerCase() !==
          (detectedThirdParty.beneficiaryName || '').toLowerCase()
          ? currentName
          : undefined;

      if (inlineChoice) {
        behalfContext = {
          relation: detectedThirdParty.relation,
          beneficiaryName:
            inlineChoice.choice === 'from_beneficiary'
              ? inlineChoice.namedPerson || detectedThirdParty.beneficiaryName
              : detectedThirdParty.beneficiaryName,
          speakerName:
            inlineChoice.choice === 'from_user'
              ? inlineChoice.namedPerson || speakerName
              : speakerName,
          status: inlineChoice.choice,
          askedOnce: true,
        };
        if (inlineChoice.choice === 'from_beneficiary') {
          if (behalfContext.beneficiaryName) {
            swappedOutName = speakerName;
            mergedFields = setApplicantNameField(
              mergedFields,
              behalfContext.beneficiaryName
            );
          } else if (speakerName) {
            swappedOutName = speakerName;
            mergedFields = setApplicantNameField(mergedFields, null);
          }
        } else if (behalfContext.speakerName) {
          mergedFields = setApplicantNameField(mergedFields, behalfContext.speakerName);
        }
      } else {
        behalfContext = {
          relation: detectedThirdParty.relation,
          beneficiaryName: detectedThirdParty.beneficiaryName,
          speakerName,
          status: 'pending_choice',
          askedOnce: true,
        };
        shouldAskBehalfNow = true;
      }
    }
  } else if (behalfContext.status === 'from_beneficiary') {
    const currentName = getApplicantNameField(mergedFields)?.value;
    if (
      currentName &&
      currentName.toLowerCase() !== (behalfContext.speakerName || '').toLowerCase()
    ) {
      behalfContext.beneficiaryName = currentName;
    } else if (
      behalfContext.beneficiaryName &&
      currentName &&
      currentName.toLowerCase() === (behalfContext.speakerName || '').toLowerCase()
    ) {
      // Prevent stale AI speaker name from overwriting confirmed beneficiary name
      swappedOutName = currentName;
      mergedFields = setApplicantNameField(mergedFields, behalfContext.beneficiaryName);
    }
  }

  const allUserMessages = [...userMessages, latestUserUtterance].filter(
    (m) => typeof m === 'string' && m.trim().length > 0
  );

  // 4. Route "To:" office strictly via state-specific / generic routing table (unless preserving an escalated 30-day follow-up officer)
  const routed = resolveRoutedAuthority(
    docType,
    mergedFields,
    aiResult?.authority,
    allUserMessages
  );
  const authority =
    preserveAuthority && aiResult?.authority?.trim()
      ? aiResult.authority.trim()
      : routed.authority;
  const officeReason =
    preserveAuthority && aiResult?.authority?.trim()
      ? '30-day follow-up escalated to the appellate / supervising authority.'
      : routed.officeReason;

  // 5. Validate every required field (including Taluk/Block/Tehsil if routing needs it) before allowing Ready to sign
  const missingSpecs = getMissingRequiredFields(
    docType,
    mergedFields,
    allUserMessages
  );
  const missing = missingSpecs.map((m) => m.label);
  const ready = missing.length === 0 && !shouldAskBehalfNow;

  // 6. Decide letter source: AI letter if available & not forced to template, else 12-type template
  const corrections = extractSelfCorrections(latestUserUtterance);
  const hasAiLetter =
    !forceTemplate &&
    typeof aiResult?.letter === 'string' &&
    aiResult.letter.trim().length > 20;

  const letterSource: LetterSource = hasAiLetter ? 'ai' : 'template';
  const rawLetter = hasAiLetter
    ? applySelfCorrectionsToLetter(aiResult!.letter!.trim(), corrections)
    : buildTemplateLetter(docType, authority, mergedFields, todayDate, allUserMessages);

  const confirmedApplicantName = getApplicantNameField(mergedFields)?.value;
  const alignedLetter = alignLetterApplicantName(
    rawLetter,
    swappedOutName,
    confirmedApplicantName
  );

  // Post-generation factuality check & localized date formatting
  const groundedLetter = enforceLetterGrounding(alignedLetter, {
    fields: mergedFields,
    userMessages: allUserMessages,
    docType,
    todayDate,
    letterLanguage: letterSource === 'ai' ? letterLanguage : 'en',
  }).letter;
  const letter =
    letterSource === 'ai' && letterLanguage
      ? localizeDateInLetter(groundedLetter, letterLanguage, todayDate)
      : groundedLetter;

  // 7. Craft warm spoken reply in the active language
  const aiLangMatchesPrimary =
    bcp47ToLanguageCode(aiResult?.reply_language) === primaryLang;
  const replyLanguage =
    (!forceTemplate &&
      aiLangMatchesPrimary &&
      aiResult?.reply_language &&
      aiResult.reply_language.trim()) ||
    defaultBcp47;

  const nextMissing = missingSpecs[0];
  const nextQuestion =
    nextMissing?.key === 'name' && behalfContext?.status === 'from_beneficiary'
      ? buildBeneficiaryNameQuestion(behalfContext.relation, primaryLang)
      : nextMissing?.questions[primaryLang] || nextMissing?.questions.en || '';
  const isEmergencyReply = Boolean(
    aiResult?.reply_to_user && /\b112\b/.test(aiResult.reply_to_user)
  );

  const docLabel = DOC_TYPE_LABELS[docType];
  let replyText: string;
  if (isEmergencyReply && aiResult?.reply_to_user) {
    replyText = aiResult.reply_to_user;
  } else if (shouldAskBehalfNow && behalfContext) {
    replyText = buildBehalfDisambiguationQuestion(
      behalfContext.relation,
      primaryLang
    );
  } else if (!ready && nextMissing) {
    if (corrections.length > 0) {
      const { oldValue, newValue } = corrections[0];
      replyText = `${buildLocalizedCorrectionAck(primaryLang, oldValue, newValue)} ${nextQuestion}`;
    } else {
      replyText = nextQuestion;
    }
  } else {
    if (
      aiResult?.reply_to_user &&
      !forceTemplate &&
      aiLangMatchesPrimary &&
      corrections.length === 0
    ) {
      replyText = aiResult.reply_to_user;
    } else if (corrections.length > 0) {
      const { oldValue, newValue } = corrections[0];
      replyText = `${buildLocalizedCorrectionAck(primaryLang, oldValue, newValue)} ${buildLocalizedReadyReply(primaryLang, authority, docLabel)}`;
    } else {
      replyText = buildLocalizedReadyReply(primaryLang, authority, docLabel);
    }
  }

  const localPlainSummary = buildLocalizedPlainSummary(
    {
      doc_type: docType,
      authority,
      fields: mergedFields,
    },
    primaryLang
  );

  const summarySpoken =
    (!forceTemplate && aiLangMatchesPrimary && aiResult?.summary_spoken?.trim()) ||
    localPlainSummary;

  return {
    replyText,
    replyLanguage,
    caseState: {
      doc_type: docType,
      authority,
      fields: mergedFields,
      missing,
      ready,
      letter,
      summary_spoken: summarySpoken,
      reply_language: replyLanguage,
      letterSource,
      officeReason,
      ...(behalfContext ? { behalfContext } : {}),
    },
  };
}

export function buildLocalizedPlainSummary(
  caseState: Pick<CaseState, 'doc_type' | 'authority' | 'fields'>,
  lang: LanguageCode
): string {
  const docLabel = DOC_TYPE_LABELS[caseState.doc_type] || 'Civic Application';
  const authority = caseState.authority || 'the concerned office';
  const nameVal = caseState.fields.find((f) =>
    /^(applicant\s*)?(full\s*)?(name|citizen|petitioner|नाम|नाव|ಹೆಸರು|പേര്|નામ|ਨਾਂ|ନାମ|নাম|نام)$/i.test(
      f.label.trim()
    )
  )?.value;
  const issueVal = caseState.fields.find((f) =>
    /issue|problem|information|details/i.test(f.label.trim())
  )?.value;

  const byLang: Record<LanguageCode, string> = {
    hi: `${nameVal ? `${nameVal} जी, ` : ''}यह ${docLabel} अर्ज़ी ${authority} के नाम लिखी गई है${issueVal ? `। इसमें ${issueVal} के समाधान का अनुरोध किया गया है` : ''}।`,
    en: `${nameVal ? `For ${nameVal}: ` : ''}This ${docLabel} is addressed to ${authority}${issueVal ? ` regarding ${issueVal}` : ''}.`,
    ta: `${nameVal ? `${nameVal} அவர்களுக்காக: ` : ''}இந்த ${docLabel} மனு ${authority} அவர்களுக்கு எழுதப்பட்டுள்ளது.`,
    bn: `${nameVal ? `${nameVal}-এর জন্য: ` : ''}এই ${docLabel} আবেদনটি ${authority}-এর উদ্দেশ্যে লেখা হয়েছে।`,
    te: `${nameVal ? `${nameVal} గారి కోసం: ` : ''}ఈ ${docLabel} అర్జీ ${authority} గారికి రాయబడింది.`,
    mr: `${nameVal ? `${nameVal} यांच्यासाठी: ` : ''}हा ${docLabel} अर्ज ${authority} यांना लिहिला आहे.`,
    kn: `${nameVal ? `${nameVal} ಅವರಿಗಾಗಿ: ` : ''}ಈ ${docLabel} ಅರ್ಜಿಯನ್ನು ${authority} ಅವರಿಗೆ ಬರೆಯಲಾಗಿದೆ.`,
    ml: `${nameVal ? `${nameVal} എന്നയാൾക്കായി: ` : ''}ഈ ${docLabel} അപേക്ഷ ${authority} എന്നവർക്ക് എഴുതിയിരിക്കുന്നു.`,
    gu: `${nameVal ? `${nameVal} માટે: ` : ''}આ ${docLabel} અરજી ${authority} ને લખવામાં આવી છે.`,
    pa: `${nameVal ? `${nameVal} ਲਈ: ` : ''}ਇਹ ${docLabel} ਅਰਜ਼ੀ ${authority} ਨੂੰ ਲਿਖੀ ਗਈ ਹੈ।`,
    or: `${nameVal ? `${nameVal} ଙ୍କ ପାଇଁ: ` : ''}ଏହି ${docLabel} ଆବେଦନ ${authority} ଙ୍କ ଉଦ୍ଦେଶ୍ୟରେ ଲେଖାଯାଇଛି।`,
    as: `${nameVal ? `${nameVal}-ৰ বাবে: ` : ''}এই ${docLabel} আবেদনখন ${authority}-লৈ লিখা হৈছে।`,
    ur: `${nameVal ? `${nameVal} کے لیے: ` : ''}یہ ${docLabel} درخواست ${authority} کے نام لکھی گئی ہے۔`,
  };
  return byLang[lang] || byLang.en;
}
