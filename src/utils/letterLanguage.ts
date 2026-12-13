import {
  CaseField,
  DocType,
  LANGUAGE_OPTIONS_BY_CODE,
  LanguageCode,
} from '../types';

export interface LetterLanguageMeta {
  code: LanguageCode;
  name: string;
  nativeName: string;
  scriptName: string;
  bcp47: string;
  rtl?: boolean;
}

export const LETTER_LANGUAGE_META: Record<LanguageCode, LetterLanguageMeta> = {
  en: {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    scriptName: 'Latin script',
    bcp47: 'en-IN',
  },
  hi: {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    scriptName: 'Devanagari script',
    bcp47: 'hi-IN',
  },
  ta: {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    scriptName: 'Tamil script',
    bcp47: 'ta-IN',
  },
  kn: {
    code: 'kn',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    scriptName: 'Kannada script',
    bcp47: 'kn-IN',
  },
  te: {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    scriptName: 'Telugu script',
    bcp47: 'te-IN',
  },
  bn: {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    scriptName: 'Bengali script',
    bcp47: 'bn-IN',
  },
  mr: {
    code: 'mr',
    name: 'Marathi',
    nativeName: 'मराठी',
    scriptName: 'Devanagari script',
    bcp47: 'mr-IN',
  },
  ml: {
    code: 'ml',
    name: 'Malayalam',
    nativeName: 'മലയാളം',
    scriptName: 'Malayalam script',
    bcp47: 'ml-IN',
  },
  gu: {
    code: 'gu',
    name: 'Gujarati',
    nativeName: 'ગુજરાતી',
    scriptName: 'Gujarati script',
    bcp47: 'gu-IN',
  },
  pa: {
    code: 'pa',
    name: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    scriptName: 'Gurmukhi script',
    bcp47: 'pa-IN',
  },
  or: {
    code: 'or',
    name: 'Odia',
    nativeName: 'ଓଡ଼ିଆ',
    scriptName: 'Odia script',
    bcp47: 'or-IN',
  },
  as: {
    code: 'as',
    name: 'Assamese',
    nativeName: 'অসমীয়া',
    scriptName: 'Assamese script',
    bcp47: 'as-IN',
  },
  ur: {
    code: 'ur',
    name: 'Urdu',
    nativeName: 'اردو',
    scriptName: 'Urdu (Perso-Arabic) script',
    bcp47: 'ur-IN',
    rtl: true,
  },
};

export function getLetterLanguageMeta(code: LanguageCode): LetterLanguageMeta {
  return LETTER_LANGUAGE_META[code] || LETTER_LANGUAGE_META.en;
}

const STATE_AND_DISTRICT_PATTERNS: Array<{
  lang: LanguageCode;
  pattern: RegExp;
}> = [
  {
    lang: 'ta',
    pattern:
      /\b(tamil\s*nadu|tamilnadu|puducherry|pondicherry|madurai|chennai|madras|coimbatore|tiruchirappalli|trichy|tiruchi|salem|tirunelveli|erode|vellore|thoothukudi|tuticorin|thanjavur|tanjore|dindigul|virudhunagar|kovilpatti|sattur|kanchipuram|kancheepuram|tiruppur|tirupur|karur|cuddalore|nagapattinam|kanyakumari|nagercoil|ramanathapuram|ramnad|sivaganga|sivagangai|namakkal|villupuram|viluppuram|dharmapuri|krishnagiri|tiruvannamalai|hosur|pollachi|pudukkottai|theni|ariyalur|perambalur|tiruvallur|chengalpattu|ranipet|tenkasi|kallakurichi|mayiladuthurai|nilgiris|ooty)\b|தமிழ்நாடு|மதுரை|சென்னை|கோயம்புத்தூர்|திருச்சி|சேலம்|திருநெல்வேலி|வேலூர்|தஞ்சாவூர்|விருதுநகர்|கோவில்பட்டி|சாத்தூர்/i,
  },
  {
    lang: 'kn',
    pattern:
      /\b(karnataka|bengaluru|bangalore|tumakuru|tumkur|mysuru|mysore|mangaluru|mangalore|hubballi|hubli|dharwad|belagavi|belgaum|kalaburagi|gulbarga|ballari|bellary|davanagere|davangere|shivamogga|shimoga|vijayapura|bijapur|udupi|hassan|mandya|kolar|raichur|bidar|chitradurga|chikkamagaluru|chikmagalur|kodagu|coorg|bagalkot|bagalkote|gadag|haveri|koppal|yadgir|chamarajanagar|chikkaballapur|ramanagara|uttara\s*kannada|dakshina\s*kannada|karwar|vijayanagara)\b|ಕರ್ನಾಟಕ|ಬೆಂಗಳೂರು|ತುಮಕೂರು|ಮೈಸೂರು|ಮಂಗಳೂರು|ಹುಬ್ಬಳ್ಳಿ|ಧಾರವಾಡ|ಬೆಳಗಾವಿ|ಕಲಬುರಗಿ|ಬಳ್ಳಾರಿ|ದಾವಣಗೆರೆ|ಶಿವಮೊಗ್ಗ|ಉಡುಪಿ|ಹಾಸನ|ಮಂಡ್ಯ/i,
  },
  {
    lang: 'te',
    pattern:
      /\b(telangana|andhra\s*pradesh|hyderabad|secunderabad|warangal|karimnagar|nizamabad|khammam|nalgonda|rangareddy|ranga\s*reddy|medchal|sangareddy|mahabubnagar|adilabad|siddipet|suryapet|visakhapatnam|vishakhapatnam|vizag|vijayawada|guntur|tirupati|nellore|kurnool|kakinada|rajahmundry|rajamahendravaram|anantapur|anantapuramu|kadapa|cuddapah|chittoor|ongole|prakasam|eluru|srikakulam|vizianagaram|machilipatnam|krishna\s*district|east\s*godavari|west\s*godavari)\b|తెలంగాణ|ఆంధ్రప్రదేశ్|హైదరాబాద్|విజయవాడ|విశాఖపట్నం|గుంటూరు|వరంగల్|తిరుపతి|నెల్లూరు|కర్నూలు/i,
  },
  {
    lang: 'bn',
    pattern:
      /\b(west\s*bengal|bengal|tripura|kolkata|calcutta|howrah|haora|darjeeling|siliguri|durgapur|asansol|bardhaman|burdwan|murshidabad|nadia|hooghly|hugli|malda|maldah|jalpaiguri|bankura|midnapore|medinipur|birbhum|purulia|cooch\s*behar|koch\s*bihar|north\s*24\s*parganas|south\s*24\s*parganas|barasat|krishnanagar|berhampore|haldia|kharagpur|alipurduar|kalimpong|jhargram|agartala)\b|পশ্চিমবঙ্গ|কলকাতা|হাওড়া|দার্জিলিং|শিলিগুড়ি|দুর্গাপুর|আসানসোল|বর্ধমান|মুর্শিদাবাদ|নদিয়া|হুগলি|ত্রিপুরা|আগরতলা/i,
  },
  {
    lang: 'mr',
    pattern:
      /\b(maharashtra|mumbai|bombay|pune|poona|nagpur|nashik|nasik|thane|aurangabad|sambhajinagar|solapur|sholapur|kolhapur|satara|sangli|ahmednagar|ahilyanagar|amravati|akola|jalgaon|latur|nanded|dhule|chandrapur|ratnagiri|sindhudurg|raigad|palghar|navi\s*mumbai|pimpri|chinchwad|beed|buldhana|gondia|gadchiroli|hingoli|jalna|nandurbar|osmanabad|dharashiv|parbhani|wardha|washim|yavatmal|bhandara)\b|महाराष्ट्र|पुणे|मुंबई|नागपूर|नाशिक|ठाणे|सोलापूर|कोल्हापूर|सातारा|सांगली|अमरावती|औरंगाबाद|छत्रपती\s*संभाजीनगर/i,
  },
  {
    lang: 'ml',
    pattern:
      /\b(kerala|lakshadweep|kochi|cochin|ernakulam|thiruvananthapuram|trivandrum|kozhikode|calicut|thrissur|trichur|kollam|quilon|kannur|cannanore|alappuzha|alleppey|palakkad|palghat|malappuram|kottayam|idukki|pathanamthitta|kasaragod|kasargod|wayanad)\b|കേരളം|കൊച്ചി|എറണാകുളം|തിരുവനന്തപുരം|കോഴിക്കോട്|തൃശ്ശൂർ|കൊല്ലം|കണ്ണൂർ|ആലപ്പുഴ|പാലക്കാട്|മലപ്പുറം|കോട്ടയം/i,
  },
  {
    lang: 'gu',
    pattern:
      /\b(gujarat|dadra|nagar\s*haveli|daman|diu|ahmedabad|amdavad|surat|vadodara|baroda|rajkot|bhavnagar|jamnagar|junagadh|gandhinagar|anand|mehsana|mahesana|navsari|valsad|bharuch|kutch|kachchh|bhuj|porbandar|amreli|banaskantha|sabarkantha|patan|surendranagar|morbi|dahod|panchmahal|kheda|narmada|tapi|botad|gir\s*somnath)\b|ગુજરાત|અમદાવાદ|સુરત|વડોદરા|રાજકોટ|ભાવનગર|જામનગર|ગાંધીનગર|જૂનાગઢ|આણંદ|મહેસાણા|કચ્છ/i,
  },
  {
    lang: 'pa',
    pattern:
      /\b(punjab|amritsar|ludhiana|jalandhar|patiala|bathinda|bhatinda|mohali|sahibzada\s*ajit\s*singh\s*nagar|pathankot|hoshiarpur|moga|ferozepur|firozpur|gurdaspur|sangrur|barnala|kapurthala|muktsar|tarn\s*taran|faridkot|fatehgarh\s*sahib|fazilka|mansa|rupnagar|ropar|nawanshahr|malerkotla)\b|ਪੰਜਾਬ|ਅੰਮ੍ਰਿਤਸਰ|ਲੁਧਿਆਣਾ|ਜਲੰਧਰ|ਪਟਿਆਲਾ|ਬਠਿੰਡਾ|ਮੋਹਾਲੀ|ਪਠਾਨਕੋਟ|ਹੁਸ਼ਿਆਰਪੁਰ|ਗੁਰਦਾਸਪੁਰ|ਸੰਗਰੂਰ/i,
  },
  {
    lang: 'or',
    pattern:
      /\b(odisha|orissa|bhubaneswar|bhubaneshwar|cuttack|puri|rourkela|sambalpur|berhampur|brahmapur|balasore|baleswar|bhadrak|baripada|angul|koraput|sundargarh|ganjam|khordha|khurda|mayurbhanj|kendrapara|jajpur|jagatsinghpur|nayagarh|dhenkanal|jharsuguda|bargarh|balangir|kalahandi|kandhamal|keonjhar|kendujhar|rayagada|malkangiri|nabarangpur|nuapada)\b|ଓଡ଼ିଶା|ଭୁବନେଶ୍ୱର|କଟକ|ପୁରୀ|ରାଉରକେଲା|ସମ୍ବଲପୁର|ବ୍ରହ୍ମପୁର|ବାଲେଶ୍ୱର|ଭଦ୍ରକ/i,
  },
  {
    lang: 'as',
    pattern:
      /\b(assam|guwahati|gauhati|dibrugarh|jorhat|silchar|tezpur|nagaon|nowgong|tinsukia|bongaigaon|barpeta|kamrup|sivasagar|sibsagar|golaghat|sonitpur|dhubri|lakhimpur|cachar|darrang|goalpara|hailakandi|karimganj|kokrajhar|morigaon|nalbari|udalguri|baksa|chirang|dhemaji|majuli|biswanath|hojai)\b|অসম|গুৱাহাটী|ডিব্ৰুগড়|যোৰহাট|শিলচৰ|তেজপুৰ|নগাঁও|তিনিচুকীয়া|বৰপেটা|কামৰূপ/i,
  },
  {
    lang: 'ur',
    pattern:
      /\b(jammu\s*(?:and|&)\s*kashmir|j\s*&\s*k|kashmir|srinagar|anantnag|baramulla|budgam|pulwama|kupwara|shopian|kulgam|bandipora|ganderbal|udhampur|rajouri|poonch|doda|kathua|kishtwar|ramban|reasi|samba)\b|جموں|کشمیر|سرینگر|اننت\s*ناگ|بارہمولہ|پلوامہ/i,
  },
  {
    lang: 'hi',
    pattern:
      /\b(bihar|uttar\s*pradesh|\bu\.?p\.?\b|madhya\s*pradesh|\bm\.?p\.?\b|rajasthan|haryana|himachal\s*pradesh|uttarakhand|uttaranchal|jharkhand|chhattisgarh|chhatisgarh|delhi|new\s*delhi|chandigarh|gopalganj|patna|gaya|muzaffarpur|bhagalpur|purnia|darbhanga|siwan|saran|chapra|chhapra|samastipur|begusarai|nalanda|rohtas|motihari|champaran|madhubani|sitamarhi|vaishali|hajipur|buxar|ara|arrah|katihar|saharsa|lucknow|kanpur|varanasi|banaras|prayagraj|allahabad|agra|meerut|noida|ghaziabad|gorakhpur|bareilly|aligarh|moradabad|jhansi|ayodhya|faizabad|mathura|saharanpur|muzaffarnagar|azamgarh|jaunpur|sultanpur|ballia|deoria|basti|gonda|bahraich|sitapur|hardoi|unnao|rae\s*bareli|amethi|mirzapur|sonbhadra|bhopal|indore|jabalpur|gwalior|ujjain|rewa|sagar|satna|ratlam|dewas|katni|chhindwara|vidisha|sehore|jaipur|jodhpur|udaipur|kota|ajmer|bikaner|alwar|bharatpur|sikar|pali|bhilwara|nagaur|churu|barmer|jaisalmer|gurugram|gurgaon|faridabad|rohtak|hisar|panipat|ambala|karnal|sonipat|yamunanagar|kurukshetra|sirsa|bhiwani|rewari|shimla|kangra|mandi|solan|kullu|dharamshala|dehradun|haridwar|nainital|haldwani|roorkee|rishikesh|almora|pauri|ranchi|jamshedpur|dhanbad|bokaro|hazaribagh|deoghar|giridih|dumka|palamu|raipur|bilaspur|durg|bhilai|korba|raigarh|rajnandgaon|jagdalpur|bastar|ambikapur)\b|बिहार|गोपालगंज|पटना|गया|मुजफ्फरपुर|भागलपुर|सिवान|उत्तर\s*प्रदेश|लखनऊ|कानपुर|वाराणसी|प्रयागराज|आगरा|मेरठ|नोएडा|गाजियाबाद|गोरखपुर|मध्य\s*प्रदेश|भोपाल|इंदौर|जबलपुर|ग्वालियर|राजस्थान|जयपुर|जोधपुर|उदयपुर|कोटा|हरियाणा|गुरुग्राम|फरीदाबाद|दिल्ली|हिमाचल\s*प्रदेश|शिमला|उत्तराखंड|देहरादून|झारखंड|रांची|छत्तीसगढ़|रायपुर/i,
  },
];

/**
 * Detects the state's official language from location fields (state/district/city),
 * target authority text, and optionally recent user messages.
 */
export function detectStateOfficialLanguage(
  fields: CaseField[] = [],
  authority = '',
  extraTexts: string[] = []
): LanguageCode | null {
  const locationFieldsText = fields
    .filter(
      (f) =>
        f &&
        typeof f.value === 'string' &&
        f.value.trim().length > 0 &&
        !/^\[.*\]$/.test(f.value.trim()) &&
        /state|district|dist|location|address|city|town|place|village|taluk|block|mandal|राज्य|जिला|ज़िला|जिल्हा|पता|மாநிலம்|மாவட்டம்|ರಾಜ್ಯ|ಜಿಲ್ಲೆ|రాష్ట్రం|జిల్లా|রাজ্য|জেলা/i.test(
          f.label || ''
        )
    )
    .map((f) => f.value)
    .join(' ');

  const allFieldValues = fields
    .filter(
      (f) =>
        f &&
        typeof f.value === 'string' &&
        f.value.trim().length > 0 &&
        !/^\[.*\]$/.test(f.value.trim())
    )
    .map((f) => f.value)
    .join(' ');

  // Search prioritized buckets: explicit location fields -> authority -> all fields -> user texts
  const buckets = [
    locationFieldsText,
    authority || '',
    allFieldValues,
    extraTexts.join(' '),
  ];

  for (const bucket of buckets) {
    if (!bucket.trim()) continue;
    for (const entry of STATE_AND_DISTRICT_PATTERNS) {
      if (entry.pattern.test(bucket)) {
        return entry.lang;
      }
    }
  }

  return null;
}

const CENTRAL_GOVT_REGEX =
  /\b(cpgrams|pgportal|central\s+gov(?:ernment|t\.?)|government\s+of\s+india|union\s+of\s+india|ministry\s+of|central\s+rti|central\s+public\s+information\s+officer|\bcpio\b|rtionline\.gov\.in|central\s+vigilance|\bcvc\b|prime\s+minister'?s?\s+office|\bpmo\b|president\s+of\s+india|indian\s+railways?|ministry\s+of\s+railways?|railway\s+board|\bepfo\b|employees'?\s+provident\s+fund|provident\s+fund\s+commissioner|income\s+tax\s+(?:department|officer|commissioner)|central\s+board\s+of\s+direct\s+taxes|passport\s+(?:officer|seva|office)|regional\s+passport|india\s+post|department\s+of\s+posts|postmaster\s+general|\bbsnl\b|\buidai\b|unique\s+identification\s+authority|reserve\s+bank\s+of\s+india|\brbi\b|banking\s+ombudsman|\bsebi\b|\btrai\b|\bdgca\b|\bnhai\b|\baiims\b|\besic\b|\bcghs\b|\bechs\b|\bugc\b|\bcbse\b|\bnta\b|national\s+consumer\s+disputes|\bncdrc\b|department\s+of\s+pension|central\s+pension|central\s+office|central\s+ministry)\b|केंद्र\s*सरकार|केन्द्रीय\s*(?:सरकार|लोक\s*सूचना\s*अधिकारी|मंत्रालय|आरटीआई)|भारत\s*सरकार|सीपीग्राम्स|रेल\s*मंत्रालय|आयकर\s*विभाग|पासपोर्ट\s*कार्यालय|மத்திய\s*அரசு|கೇಂದ್ರ\s*ಸರ್ಕಾರ/i;

/**
 * Returns true when a petition is directed to a Central Government ministry,
 * CPGRAMS, Central RTI / CPIO, or Union agency (defaulting to English).
 */
export function isCentralGovernmentPetition(
  docType?: DocType | string,
  authority = '',
  fields: CaseField[] = [],
  extraTexts: string[] = []
): boolean {
  const fieldText = fields
    .map((f) => `${f?.label || ''} ${f?.value || ''}`)
    .join(' ');
  const combined = `${authority || ''} ${fieldText} ${extraTexts.join(' ')}`;

  if (CENTRAL_GOVT_REGEX.test(combined)) {
    return true;
  }

  // RTI explicitly mentioning a central department/ministry is caught above;
  // regular district/state RTI, pension, ration, land, police, etc. remain state offices.
  void docType;
  return false;
}

export interface ResolveLetterLanguageParams {
  docType?: DocType;
  authority?: string;
  fields?: CaseField[];
  spokenLanguage: LanguageCode;
  userTexts?: string[];
}

/**
 * Resolves the state official language button shown next to "English" in the
 * Letter Language toggle. Falls back to the user's spoken language if the state
 * isn't known yet (and Hindi if the user is speaking English with no state yet).
 */
export function resolveStateToggleLanguage(
  params: ResolveLetterLanguageParams
): LanguageCode {
  const detectedStateLang = detectStateOfficialLanguage(
    params.fields || [],
    params.authority || '',
    params.userTexts || []
  );
  if (detectedStateLang && detectedStateLang !== 'en') {
    return detectedStateLang;
  }
  if (params.spokenLanguage && params.spokenLanguage !== 'en') {
    return params.spokenLanguage;
  }
  return 'hi';
}

/**
 * Resolves the automatic default letter language:
 * - Central government petitions (CPGRAMS, central RTI, Union ministries, etc.) -> 'en'
 * - State offices -> State's official language (based on state/district mentioned)
 * - If state isn't known yet -> user's spoken language
 */
export function resolveDefaultLetterLanguage(
  params: ResolveLetterLanguageParams
): LanguageCode {
  if (
    isCentralGovernmentPetition(
      params.docType,
      params.authority || '',
      params.fields || [],
      params.userTexts || []
    )
  ) {
    return 'en';
  }

  const stateLang = detectStateOfficialLanguage(
    params.fields || [],
    params.authority || '',
    params.userTexts || []
  );
  if (stateLang) {
    return stateLang;
  }

  return params.spokenLanguage || 'hi';
}

/**
 * Normalizes a persisted or legacy LetterLanguageSetting value.
 */
export function isLanguageCode(value: unknown): value is LanguageCode {
  return (
    typeof value === 'string' &&
    LANGUAGE_OPTIONS_BY_CODE.has(value as LanguageCode)
  );
}

export {
  formatLocalizedDate,
  localizeDateInLetter,
} from './letterGrounding.js';

