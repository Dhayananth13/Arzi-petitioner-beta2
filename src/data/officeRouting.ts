import { CaseField, DocType, LanguageCode } from '../types';

export interface RequiredFieldSpec {
  key: string;
  label: string;
  labelPattern: RegExp;
  questions: Record<LanguageCode, string>;
}

export interface OnlinePortalSpec {
  name: string;
  url: string;
}

export interface OfficeRoutingRule {
  docType: DocType;
  label: string;
  officeTitle: string;
  officeReason: string;
  typicalPlace: string;
  onlinePortal?: OnlinePortalSpec;
  onlineNote: string;
  keywords: RegExp;
  requiredFields: RequiredFieldSpec[];
}

const COMMON_NAME_FIELD: RequiredFieldSpec = {
  key: 'name',
  label: 'Name',
  labelPattern: /^(applicant\s*)?(full\s*)?(name|citizen|petitioner|नाम|नाव|ಹೆಸರು|പേര്|નામ|ਨਾਂ|ନାମ|নাম|نام)$/i,
  questions: {
    hi: 'कृपया अपना पूरा नाम बताइए।',
    en: 'Could you please tell me your full name?',
    ta: 'உங்கள் முழுப் பெயரைச் சொல்ல முடியுமா?',
    bn: 'দয়া করে আপনার পুরো নাম বলুন।',
    te: 'దయచేసి మీ పూర్తి పేరు చెప్పండి.',
    mr: 'कृपया तुमचे पूर्ण नाव सांगा.',
    kn: 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರನ್ನು ಹೇಳಿ.',
    ml: 'ദയവായി നിങ്ങളുടെ മുഴുവൻ പേര് പറയാമോ?',
    gu: 'કૃપા કરીને તમારું પૂરું નામ જણાવો.',
    pa: 'ਕਿਰਪਾ ਕਰਕੇ ਆਪਣਾ ਪੂਰਾ ਨਾਮ ਦੱਸੋ।',
    or: 'ଦୟାକରି ଆପଣଙ୍କ ପୂରା ନାମ କୁହନ୍ତୁ।',
    as: 'অনুগ্ৰহ কৰি আপোনাৰ সম্পূৰ্ণ নাম কওক।',
    ur: 'براہِ کرم اپنا پورا نام بتائیے۔',
  },
};

const COMMON_LOCATION_FIELD: RequiredFieldSpec = {
  key: 'location',
  label: 'Location (Village/District)',
  labelPattern: /^(location|village|ward|street|locality|mohalla|colony|hamlet|panchayat|gram|block|taluk|taluka|tehsil|mandal|sub-?division|district|address|city|town|place|गाँव|ग्राम|वार्ड|मोहल्ला|जिला|ज़िला|जिल्हा|ब्लॉक|तहसील|तालुका|प्रखंड|पता|கிராமம்|ஊர்|வார்டு|தெரு|பகுதி|வட்டம்|தாலுகா|மாவட்டம்|మండలం|జిల్లా|গ্রাম|জেলা|ಗ್ರಾಮ|ತಾಲೂಕು|ಜಿಲ್ಲೆ|വില്ലേജ്|താലൂക്ക്|ജില്ല|ગામ|તાલુકો|જિલ્લો|ਪਿੰਡ|ਤਹਿਸੀਲ|ਜ਼ਿਲ੍ਹਾ|ଗାଁ|ବ୍ଲକ|ଜିଲ୍ଲା|গাঁও|জিলা|گاؤں|تحصیل|ضلع)/i,
  questions: {
    hi: 'आप किस गाँव या वार्ड, ब्लॉक और ज़िले से बोल रहे हैं?',
    en: 'Which village or ward, block, and district are you from?',
    ta: 'நீங்கள் எந்த கிராமம் அல்லது வார்டு, வட்டம் மற்றும் மாவட்டத்தைச் சேர்ந்தவர்?',
    bn: 'আপনি কোন গ্রাম বা ওয়ার্ড, ব্লক ও জেলা থেকে বলছেন?',
    te: 'మీరు ఏ గ్రామం లేదా వార్డు, మండలం మరియు జిల్లా నుండి మాట్లాడుతున్నారు?',
    mr: 'तुम्ही कोणत्या गाव किंवा वॉर्ड, तालुका आणि जिल्ह्यातून बोलत आहात?',
    kn: 'ನೀವು ಯಾವ ಗ್ರಾಮ ಅಥವಾ ವಾರ್ಡ್, ತಾಲೂಕು ಮತ್ತು ಜಿಲ್ಲೆಯಿಂದ ಮಾತನಾಡುತ್ತಿದ್ದೀರಿ?',
    ml: 'നിങ്ങൾ ഏത് ഗ്രാമം അല്ലെങ്കിൽ വാർഡ്, താലൂക്ക്, ജില്ലയിൽ നിന്നാണ്?',
    gu: 'તમે કયા ગામ કે વોર્ડ, તાલુકા અને જિલ્લામાંથી બોલો છો?',
    pa: 'ਤੁਸੀਂ ਕਿਸ ਪਿੰਡ ਜਾਂ ਵਾਰਡ, ਬਲਾਕ ਅਤੇ ਜ਼ਿਲ੍ਹੇ ਤੋਂ ਬੋਲ ਰਹੇ ਹੋ?',
    or: 'ଆପଣ କେଉଁ ଗାଁ ବା ୱାର୍ଡ, ବ୍ଲକ ଏବଂ ଜିଲ୍ଲାରୁ କହୁଛନ୍ତି?',
    as: 'আপুনি কোন গাঁও বা ৱাৰ্ড, ব্লক আৰু জিলাৰ পৰা কৈছে?',
    ur: 'آپ کس گاؤں یا وارڈ، بلاک اور ضلع سے بول رہے ہیں؟',
  },
};

export const VILLAGE_WARD_ONLY_FIELD: RequiredFieldSpec = {
  key: 'location',
  label: 'Location (Village/Ward)',
  labelPattern: /^(village|ward|street|locality|mohalla|colony|hamlet|panchayat|gram|गाँव|ग्राम|वार्ड|मोहल्ला|கிராமம்|ஊர்|வார்டு|தெரு|பகுதி|గ్రామం|వార్డు|গ্রাম|ওয়ার্ড|ಗ್ರಾಮ|ವಾರ್ಡ್|വില്ലേജ്|വാർഡ്|ગામ|વોર્ડ|ਪਿੰਡ|ਵਾਰਡ|ଗାଁ|ୱାର୍ଡ|গাঁও|ৱাৰ্ড|گاؤں|وارڈ)/i,
  questions: {
    hi: 'आप किस गाँव या वार्ड में रहते हैं?',
    en: 'Which village or ward do you live in?',
    ta: 'நீங்கள் எந்த கிராமம் அல்லது வார்டில் வசிக்கிறீர்கள்?',
    bn: 'আপনি কোন গ্রাম বা ওয়ার্ডে থাকেন?',
    te: 'మీరు ఏ గ్రామం లేదా వార్డులో నివసిస్తున్నారు?',
    mr: 'तुम्ही कोणत्या गावात किंवा वॉर्डात राहता?',
    kn: 'ನೀವು ಯಾವ ಗ್ರಾಮ ಅಥವಾ ವಾರ್ಡ್‌ನಲ್ಲಿ ವಾಸಿಸುತ್ತೀರಿ?',
    ml: 'നിങ്ങൾ ഏത് ഗ്രാമത്തിൽ അല്ലെങ്കിൽ വാർഡിലാണ് താമസിക്കുന്നത്?',
    gu: 'તમે કયા ગામ કે વોર્ડમાં રહો છો?',
    pa: 'ਤੁਸੀਂ ਕਿਸ ਪਿੰਡ ਜਾਂ ਵਾਰਡ ਵਿੱਚ ਰਹਿੰਦੇ ਹੋ?',
    or: 'ଆପଣ କେଉଁ ଗାଁ ବା ୱାର୍ଡରେ ରୁହନ୍ତି?',
    as: 'আপুনি কোন গাঁও বা ৱাৰ্ডত থাকে?',
    ur: 'آپ کس گاؤں یا وارڈ میں رہتے ہیں؟',
  },
};

export const PIN_CODE_REQUIRED_FIELD: RequiredFieldSpec = {
  key: 'pin_code',
  label: 'PIN Code',
  labelPattern: /^(pin\s*code|pincode|pin|postal\s*code|पिन\s*कोड|அஞ்சல்\s*குறியீடு|பின்\s*கோட்|পিন\s*কোড|పిన్\s*కోడ్|ಪಿನ್\s*ಕೋಡ್|പിൻ\s*കോഡ്|પિન\s*કોડ|ਪਿੰਨ\s*ਕੋਡ|ପିନ୍\s*କୋଡ୍|পিন\s*ক’ড|پن\s*کوڈ)/i,
  questions: {
    hi: 'आपके क्षेत्र का पिन कोड क्या है?',
    en: 'What is your area PIN code?',
    ta: 'உங்கள் பகுதியின் அஞ்சல் குறியீடு (PIN code) என்ன?',
    bn: 'আপনার এলাকার পিন কোড কত?',
    te: 'మీ ప్రాంతం పిన్ కోడ్ ఏమిటి?',
    mr: 'तुमच्या भागाचा पिन कोड काय आहे?',
    kn: 'ನಿಮ್ಮ ಪ್ರದೇಶದ ಪಿನ್ ಕೋಡ್ ಏನು?',
    ml: 'നിങ്ങളുടെ പ്രദേശത്തിന്റെ പിൻ കോഡ് എന്താണ്?',
    gu: 'તમારા વિસ્તારનો પિન કોડ શું છે?',
    pa: 'ਤੁਹਾਡੇ ਇਲਾਕੇ ਦਾ ਪਿੰਨ ਕੋਡ ਕੀ ਹੈ?',
    or: 'ଆପଣଙ୍କ ଅଞ୍ଚଳର ପିନ୍ କୋଡ୍ କଣ?',
    as: 'আপোনাৰ এলেকাৰ পিন ক’ড কি?',
    ur: 'آپ کے علاقے کا پن کوڈ کیا ہے؟',
  },
};

const EXPLICIT_VILLAGE_WARD_LABEL_REGEX =
  /^(village|ward|street|locality|mohalla|colony|hamlet|panchayat|gram|gram\s*panchayat|गाँव|ग्राम|वार्ड|मोहल्ला|கிராமம்|ஊர்|வார்டு|தெரு|பகுதி|గ్రామం|వార్డు|গ্রাম|ওয়ার্ড|ಗ್ರಾಮ|ವಾರ್ಡ್|വില്ലേജ്|വാർഡ്|ગામ|વોર્ડ|ਪਿੰਡ|ਵਾਰਡ|ଗାଁ|ୱାର୍ଡ|গাঁও|ৱাৰ্ড|گاؤں|وارڈ)/i;

const HIGHER_ADMIN_LABEL_REGEX =
  /^(district|dist\.?|taluk|taluka|block|tehsil|mandal|sub-?division|anchal|state|जिला|ज़िला|जिल्हा|ब्लॉक|तहसील|तालुका|प्रखंड|राज्य|மாவட்டம்|வட்டம்|தாலுகா|மாநிலம்|జిల్లా|మండలం|రాష్ట్రం|জেলা|ব্লক|রাজ্য|ಜಿಲ್ಲೆ|ತಾಲೂಕು|ರಾಜ್ಯ|ജില്ല|താലൂക്ക്|സംസ്ഥാനം|જિલ્લો|તાલુકો|રાજ્ય|ਜ਼ਿਲ੍ਹਾ|ਤਹਿਸੀਲ|ਰਾਜ|ଜିଲ୍ଲା|ବ୍ଲକ|ରାଜ୍ୟ|জিলা|ৰাজ্য|ضلع|تحصیل|ریاست)/i;

const GENERIC_LOCATION_LABEL_REGEX =
  /^(location|address|place|town|city|पता|पत्ता|ಸ್ಥಳ|സ്ഥലം|સ્થળ|ਪਤਾ|ଠିକଣା|ঠিকনা|پتہ)/i;

const HIGHER_ADMIN_SEGMENT_REGEX =
  /\b(district|dist\.?|taluk|taluka|block|tehsil|mandal|sub-?division|anchal|state|tamil\s*nadu|karnataka|bihar|uttar\s*pradesh|maharashtra|west\s*bengal|kerala|gujarat|punjab|odisha|assam|telangana|andhra\s*pradesh|rajasthan|madhya\s*pradesh|haryana|jharkhand|chhattisgarh|uttarakhand|himachal\s*pradesh|delhi|jammu|kashmir|goa|tripura|manipur|meghalaya|mizoram|nagaland|sikkim|arunachal|puducherry)\b|जिला|ज़िला|ब्लॉक|तहसील|तालुका|प्रखंड|राज्य|மாவட்டம்|வட்டம்|தாலுகா|மாநிலம்|தமிழ்நாடு|ಕರ್ನಾಟಕ|ಜಿಲ್ಲೆ|ತಾಲೂಕು/i;

const KNOWN_DISTRICT_ONLY_NAMES_REGEX =
  /^(madurai|chennai|coimbatore|salem|erode|vellore|thanjavur|trichy|tiruchirappalli|tirunelveli|dindigul|virudhunagar|kanchipuram|tiruppur|karur|cuddalore|theni|pudukkottai|bengaluru|bangalore|tumakuru|tumkur|mysuru|mysore|mangaluru|mangalore|hubballi|dharwad|belagavi|kalaburagi|ballari|davanagere|shivamogga|udupi|hassan|mandya|kolar|patna|gaya|gopalganj|sitamarhi|muzaffarpur|bhagalpur|darbhanga|siwan|nalanda|purnia|lucknow|kanpur|varanasi|prayagraj|allahabad|agra|meerut|gorakhpur|noida|ghaziabad|bareilly|aligarh|jhansi|ayodhya|mathura|pune|mumbai|nagpur|nashik|thane|kolkata|howrah|hyderabad|warangal|vijayawada|visakhapatnam|guntur|kochi|ernakulam|thiruvananthapuram|kozhikode|ahmedabad|surat|vadodara|rajkot|amritsar|ludhiana|jalandhar|bhubaneswar|cuttack|puri|guwahati|dibrugarh|jaipur|jodhpur|udaipur|bhopal|indore|ranchi|raipur|srinagar|மதுரை|சென்னை|கோயம்புத்தூர்|ಬೆಂಗಳೂರು|ತುಮಕೂರು|ಮೈಸೂರು|गोपालगंज|पटना|लखनऊ)$/i;

const VALID_PIN_CODE_REGEX = /\b[1-9]\d{5}\b/;

function isFilledRawValue(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && !/^\[.*\]$/.test(trimmed);
}

/**
 * "Location" is ONLY considered filled when a village or ward (or street/locality)
 * is provided — NOT when only District, Taluk/Block/Tehsil, or State is given.
 */
export function hasVillageOrWardValue(fields: CaseField[] = []): boolean {
  const higherValues = new Set(
    fields
      .filter((f) => HIGHER_ADMIN_LABEL_REGEX.test(f.label.trim()) && isFilledRawValue(f.value))
      .map((f) =>
        f.value
          .trim()
          .toLowerCase()
          .replace(/\s+(?:district|dist\.?|taluk|taluka|block|tehsil|mandal)$/i, '')
      )
  );

  for (const field of fields) {
    const label = field.label.trim();
    if (!isFilledRawValue(field.value)) continue;
    const val = field.value.trim();

    if (EXPLICIT_VILLAGE_WARD_LABEL_REGEX.test(label)) {
      if (!HIGHER_ADMIN_SEGMENT_REGEX.test(val) && !VALID_PIN_CODE_REGEX.test(val)) {
        return true;
      }
      // Allow values like "Ward 12" even if digits exist
      if (/\bward\b|வார்டு|वार्ड|ವಾರ್ಡ್/i.test(val)) {
        return true;
      }
    }

    if (GENERIC_LOCATION_LABEL_REGEX.test(label)) {
      const segments = val
        .split(/[,/]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const seg of segments) {
        if (VALID_PIN_CODE_REGEX.test(seg) && /^\s*(?:pin\s*(?:code)?\s*[:=-]?\s*)?\d{6}\s*$/i.test(seg)) {
          continue;
        }
        if (HIGHER_ADMIN_SEGMENT_REGEX.test(seg)) continue;
        const normalizedSeg = seg.toLowerCase();
        if (higherValues.has(normalizedSeg)) continue;
        // If a single-segment generic Location is just a known district/city name, it is NOT a village/ward
        if (segments.length === 1 && KNOWN_DISTRICT_ONLY_NAMES_REGEX.test(normalizedSeg)) {
          continue;
        }
        if (KNOWN_DISTRICT_ONLY_NAMES_REGEX.test(normalizedSeg)) {
          continue;
        }
        return true;
      }
    }
  }

  return false;
}

export function hasHigherLocationOnly(fields: CaseField[] = []): boolean {
  if (hasVillageOrWardValue(fields)) return false;
  return fields.some(
    (f) =>
      (HIGHER_ADMIN_LABEL_REGEX.test(f.label.trim()) ||
        GENERIC_LOCATION_LABEL_REGEX.test(f.label.trim())) &&
      isFilledRawValue(f.value)
  );
}

export function hasPinCodeValue(fields: CaseField[] = []): boolean {
  return fields.some((f) => {
    if (!isFilledRawValue(f.value)) return false;
    const label = f.label.trim();
    if (PIN_CODE_REQUIRED_FIELD.labelPattern.test(label)) {
      return VALID_PIN_CODE_REGEX.test(f.value);
    }
    if (
      GENERIC_LOCATION_LABEL_REGEX.test(label) ||
      EXPLICIT_VILLAGE_WARD_LABEL_REGEX.test(label)
    ) {
      return VALID_PIN_CODE_REGEX.test(f.value);
    }
    return false;
  });
}

const COMMON_ISSUE_FIELD: RequiredFieldSpec = {
  key: 'issue',
  label: 'Problem Details',
  labelPattern: /^(issue|problem|grievance|complaint|subject|matter|details|समस्या|समस्ये|பிரச்சனை|সমস্যা|సమస్య|अडचण|ಸಮಸ್ಯೆ|പ്രശ്നം|સમસ્યા|ਸਮੱਸਿਆ|ସମସ୍ୟା|مسئلہ)/i,
  questions: {
    hi: 'कृपया संक्षेप में बताइए कि क्या समस्या हुई है और आप क्या सहायता चाहते हैं?',
    en: 'Could you briefly describe what happened and what help you need?',
    ta: 'என்ன பிரச்சனை நடந்தது மற்றும் என்ன உதவி தேவை என்பதைச் சுருக்கமாகச் சொல்லுங்கள்.',
    bn: 'কী সমস্যা হয়েছে এবং আপনি কী সাহায্য চান তা সংক্ষেপে বলুন।',
    te: 'ఏమి సమస్య జరిగిందో మరియు మీకు ఏ సహాయం కావాలో సంక్షిప్తంగా చెప్పండి.',
    mr: 'नेमकी काय समस्या झाली आहे आणि तुम्हाला काय मदत हवी आहे ते थोडक्यात सांगा.',
    kn: 'ಏನು ಸಮಸ್ಯೆ ಆಗಿದೆ ಮತ್ತು ನಿಮಗೆ ಯಾವ ಸಹಾಯ ಬೇಕು ಎಂಬುದನ್ನು ಸಂಕ್ಷಿಪ್ತವಾಗಿ ಹೇಳಿ.',
    ml: 'എന്താണ് പ്രശ്നം എന്നും എന്ത് സഹായമാണ് വേണ്ടതെന്നും ചുരുക്കി പറയാമോ?',
    gu: 'શું સમસ્યા થઈ છે અને તમને કઈ મદદ જોઈએ છે તે ટૂંકમાં જણાવો.',
    pa: 'ਕਿਰਪਾ ਕਰਕੇ ਸੰਖੇਪ ਵਿੱਚ ਦੱਸੋ ਕਿ ਕੀ ਸਮੱਸਿਆ ਹੋਈ ਹੈ ਅਤੇ ਤੁਹਾਨੂੰ ਕੀ ਮਦਦ ਚਾਹੀਦੀ ਹੈ?',
    or: 'କଣ ଅସୁବିଧା ହୋଇଛି ଏବଂ ଆପଣ କି ସାହାଯ୍ୟ ଚାହୁଁଛନ୍ତି ସଂକ୍ଷେପରେ କୁହନ୍ତୁ।',
    as: 'কি সমস্যা হৈছে আৰু আপোনাক কি সহায় লাগে চমুকৈ কওক।',
    ur: 'براہِ کرم مختصر بتائیے کہ کیا مسئلہ ہوا ہے اور آپ کو کیا مدد چاہیے؟',
  },
};

export const OFFICE_ROUTING_TABLE: Record<DocType, OfficeRoutingRule> = {
  pension_complaint: {
    docType: 'pension_complaint',
    label: 'Pension Complaint',
    officeTitle: 'District Social Welfare Officer',
    officeReason:
      'Old-age, widow, and disability social security pensions are verified and released by the District Social Welfare Officer.',
    typicalPlace: 'District Collectorate / Social Welfare Office / Block Office',
    onlinePortal: {
      name: 'CPGRAMS Public Grievance Portal',
      url: 'https://pgportal.gov.in/',
    },
    onlineNote:
      'Pension complaints can also be submitted online via CPGRAMS or through your state pension portal / nearest Common Service Centre (CSC).',
    keywords: /pension|पेंशन|वृद्धावस्था|विधवा|widow\s+pension|old[\s-]*age|divyang|दिव्यांग|पेन्शन|ओய்வூதியம்|ஓய்வூதியம்|முதியோர்|விதவை|পেনশন|పెన్షన్|ಪಿಂಚಣಿ|ಪೆನ್ಶನ್|ವೃದ್ಧಾಪ್ಯ|ವಿಧವಾ|പെൻഷൻ|വാർദ്ധക്യ|પેન્શન|વૃદ્ધાવસ્થા|ਪੈਨਸ਼ਨ|ਬੁਢਾਪਾ|ପେନସନ|ଭତ୍ତା|পেন্সন|পেনচন|پینشن|پنشن|بیوہ/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'pension_id',
        label: 'Pension ID',
        labelPattern: /pension\s*id|ppo|scheme\s*id|beneficiary\s*id|पेंशन\s*आईडी/i,
        questions: {
          hi: 'आपका पेंशन आईडी नंबर क्या है?',
          en: 'What is your Pension ID number?',
          ta: 'உங்கள் ஓய்வூதிய அடையாள எண் (Pension ID) என்ன?',
          bn: 'আপনার পেনশন আইডি নম্বর কী?',
          te: 'మీ పెన్షన్ ఐడి నంబర్ ఏమిటి?',
          mr: 'तुमचा पेन्शन आयडी क्रमांक काय आहे?',
          kn: 'ನಿಮ್ಮ ಪಿಂಚಣಿ ಐಡಿ ಸಂಖ್ಯೆ ಏನು?',
          ml: 'നിങ്ങളുടെ പെൻഷൻ ഐഡി നമ്പർ എന്താണ്?',
          gu: 'તમારો પેન્શન આઈડી નંબર શું છે?',
          pa: 'ਤੁਹਾਡਾ ਪੈਨਸ਼ਨ ਆਈਡੀ ਨੰਬਰ ਕੀ ਹੈ?',
          or: 'ଆପଣଙ୍କ ପେନସନ ଆଇଡି ନମ୍ବର କଣ?',
          as: 'আপোনাৰ পেন্সন আইডি নম্বৰ কি?',
          ur: 'آپ کا پنشن آئی ڈی نمبر کیا ہے؟',
        },
      },
      {
        key: 'last_paid',
        label: 'Last Paid Month',
        labelPattern: /last\s*paid|last\s*payment|since|stopped|month|duration|पिछली\s*बार|कब\s*से/i,
        questions: {
          hi: 'पिछली बार आपकी पेंशन किस महीने में आई थी?',
          en: 'Which month did you last receive your pension?',
          ta: 'கடைசியாக எந்த மாதத்தில் உங்கள் ஓய்வூதியம் வந்தது?',
          bn: 'শেষ কোন মাসে আপনি পেনশন পেয়েছিলেন?',
          te: 'చివరిసారిగా మీ పెన్షన్ ఏ నెలలో వచ్చింది?',
          mr: 'शेवटच्या वेळी तुमचे पेन्शन कोणत्या महिन्यात आले होते?',
          kn: 'ಕೊನೆಯ ಬಾರಿ ನಿಮ್ಮ ಪಿಂಚಣಿ ಯಾವ ತಿಂಗಳಲ್ಲಿ ಬಂದಿತ್ತು?',
          ml: 'അവസാനമായി ഏത് മാസത്തിലാണ് നിങ്ങൾക്ക് പെൻഷൻ ലഭിച്ചത്?',
          gu: 'છેલ્લે તમને પેન્શન કયા મહિનામાં મળ્યું હતું?',
          pa: 'ਆਖ਼ਰੀ ਵਾਰ ਤੁਹਾਡੀ ਪੈਨਸ਼ਨ ਕਿਸ ਮਹੀਨੇ ਆਈ ਸੀ?',
          or: 'ଶେଷ ଥର ଆପଣଙ୍କ ପେନସନ କେଉଁ ମାସରେ ଆସିଥିଲା?',
          as: 'শেষবাৰ আপোনাৰ পেন্সন কোন মাহত আহিছিল?',
          ur: 'آخری بار آپ کی پنشن کس مہینے میں آئی تھی؟',
        },
      },
    ],
  },

  rti_application: {
    docType: 'rti_application',
    label: 'RTI Application',
    officeTitle: 'Public Information Officer (PIO)',
    officeReason:
      'Applications under Section 6(1) of the RTI Act, 2005 must be addressed to the department Public Information Officer (PIO).',
    typicalPlace: 'PIO desk at the concerned department office (or Block / District office)',
    onlinePortal: {
      name: 'RTI Online Portal (Central Govt)',
      url: 'https://rtionline.gov.in/',
    },
    onlineNote:
      'Central Govt RTI requests can be filed on rtionline.gov.in; for state offices, use your state RTI portal or submit in person / by Speed Post with ₹10 fee.',
    keywords: /\brti\b|right to information|सूचना का अधिकार|आरटीआई|\bpio\b|information\s+under\s+section|ஆர்டிஐ|தகவல்\s+அறியும்|आरटीआय|আরটিআই|ఆర్టీఐ|ಆರ್‌ಟಿಐ|ಮಾಹಿತಿ\s*ಹಕ್ಕು|ആർടിഐ|വിവരാവകാശ|આરટીઆઈ|માહિતી\s*અધિકાર|ਆਰਟੀਆਈ|ਸੂਚਨਾ\s*ਦਾ\s*ਅਧਿਕਾਰ|ଆରଟିଆଇ|ସୂଚନା\s*ଅଧিকার|আৰটিআই|تھ|حقِ\s*معلومات|آر\s*ٹی\s*آئی/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'department',
        label: 'Department / Office',
        labelPattern: /department|office|ministry|panchayat|municipality|विभाग|कार्यालय/i,
        questions: {
          hi: 'आप किस सरकारी विभाग या कार्यालय से जानकारी माँग रहे हैं?',
          en: 'Which government department or office are you seeking information from?',
          ta: 'எந்த அரசுத் துறை அல்லது அலுவலகத்திடமிருந்து தகவல் கேட்கிறீர்கள்?',
          bn: 'আপনি কোন সরকারি বিভাগ বা অফিস থেকে তথ্য চাইছেন?',
          te: 'మీరు ఏ ప్రభుత్వ విభాగం లేదా కార్యాలయం నుండి సమాచారం కోరుతున్నారు?',
          mr: 'तुम्ही कोणत्या सरकारी विभागाकडून किंवा कार्यालयाकडून माहिती मागत आहात?',
          kn: 'ನೀವು ಯಾವ ಸರ್ಕಾರಿ ಇಲಾಖೆ ಅಥವಾ ಕಚೇರಿಯಿಂದ ಮಾಹಿತಿ ಕೇಳುತ್ತಿದ್ದೀರಿ?',
          ml: 'നിങ്ങൾ ഏത് സർക്കാർ വകുപ്പിൽ നിന്നോ ഓഫീസിൽ നിന്നോ ആണ് വിവരങ്ങൾ തേടുന്നത്?',
          gu: 'તમે કયા સરકારી વિભાગ કે કચેરી પાસેથી માહિતી માગી રહ્યા છો?',
          pa: 'ਤੁਸੀਂ ਕਿਸ ਸਰਕਾਰੀ ਵਿਭਾਗ ਜਾਂ ਦਫ਼ਤਰ ਤੋਂ ਜਾਣਕਾਰੀ ਮੰਗ ਰਹੇ ਹੋ?',
          or: 'ଆପଣ କେଉଁ ସରକାରୀ ବିଭାଗ ବା ଅଫିସରୁ ସୂଚନା ମାଗୁଛନ୍ତି?',
          as: 'আপুনি কোনটো চৰকাৰী বিভাগ বা কাৰ্যালয়ৰ পৰা তথ্য বিচাৰিছে?',
          ur: 'آپ کس سرکاری محکمے یا دفتر سے معلومات مانگ رہے ہیں؟',
        },
      },
      {
        key: 'information_sought',
        label: 'Information Requested',
        labelPattern: /information|question|record|issue|problem|subject|जानकारी/i,
        questions: {
          hi: 'आप ठीक-ठीक कौन सी जानकारी या दस्तावेज़ की कॉपी चाहते हैं?',
          en: 'What specific information or copies of records would you like to request?',
          ta: 'எந்தக் குறிப்பிட்ட தகவல் அல்லது ஆவண நகல்களைக் கேட்க விரும்புகிறீர்கள்?',
          bn: 'আপনি ঠিক কোন তথ্য বা নথির কপি চাইছেন?',
          te: 'మీరు ఖచ్చితంగా ఏ సమాచారం లేదా రికార్డుల కాపీలు కోరుతున్నారు?',
          mr: 'तुम्हाला नेमकी कोणती माहिती किंवा कागदपत्रांची प्रत हवी आहे?',
          kn: 'ನಿಮಗೆ ನಿಖರವಾಗಿ ಯಾವ ಮಾಹಿತಿ ಅಥವಾ ದಾಖಲೆಗಳ ಪ್ರತಿಗಳು ಬೇಕು?',
          ml: 'നിങ്ങൾക്ക് കൃത്യമായി ഏത് വിവരങ്ങളോ രേഖകളുടെ പകർപ്പുകളോ ആണ് വേണ്ടത്?',
          gu: 'તમને ચોક્કસ કઈ માહિતી અથવા દસ્તાવેજોની નકલ જોઈએ છે?',
          pa: 'ਤੁਸੀਂ ਠੀਕ-ਠੀਕ ਕਿਹੜੀ ਜਾਣਕਾਰੀ ਜਾਂ ਦਸਤਾਵੇਜ਼ਾਂ ਦੀ ਕਾਪੀ ਚਾਹੁੰਦੇ ਹੋ?',
          or: 'ଆପଣ ଠିକ୍ କେଉଁ ସୂଚନା କିମ୍ବା କାଗଜପତ୍ରର ନକଲ ଚାହୁଁଛନ୍ତି?',
          as: 'আপুনি ঠিক কি তথ্য বা নথিৰ কপি বিচাৰিছে?',
          ur: 'آپ کو بالکل کون سی معلومات یا دستاویزات کی نقل چاہیے؟',
        },
      },
    ],
  },

  ration_card_request: {
    docType: 'ration_card_request',
    label: 'Ration Card Request',
    officeTitle: 'District Food & Civil Supplies Officer',
    officeReason:
      'Ration card issuance, member updates, and PDS grain complaints are handled by the District Food & Civil Supplies Officer.',
    typicalPlace: 'District Food & Civil Supplies Office / Block Supply Office',
    onlinePortal: {
      name: 'NFSA Citizen Portal',
      url: 'https://nfsa.gov.in/',
    },
    onlineNote:
      'Ration card requests can also be initiated via the NFSA / state food portal or at your nearest Common Service Centre (CSC).',
    keywords: /ration|rashan|राशन|रेशन|\bpds\b|\bbpl\b|aay|nfsa|food\s*grain|अनाज|कोटेदार|dealer|ரேஷன்|அரிசி|arisi|chawal|चावल|biyyam|బియ్యం|রেশন|ಪಡಿತರ|ರೇಷನ್|ಅಕ್ಕಿ|akki|റേഷൻ|അരി|રેશન|અનાજ|રાશન|ਰਾਸ਼ਨ|ਅਨਾਜ|ରେସନ|ଚାଉଳ|ৰেচন|চাউল|راشن|اناج/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'ration_card_id',
        label: 'Ration Card / Application Ref',
        labelPattern: /ration\s*card|card\s*number|application\s*(id|number|ref)|राशन\s*कार्ड/i,
        questions: {
          hi: 'आपका राशन कार्ड नंबर या आवेदन संख्या क्या है?',
          en: 'What is your Ration Card number or application reference?',
          ta: 'உங்கள் ரேஷன் கார்டு எண் அல்லது விண்ணப்ப எண் என்ன?',
          bn: 'আপনার রেশন কার্ড নম্বর বা আবেদন নম্বর কী?',
          te: 'మీ రేషన్ కార్డు నంబర్ లేదా దరఖాస్తు సంఖ్య ఏమిటి?',
          mr: 'तुमचा रेशन कार्ड क्रमांक किंवा अर्ज क्रमांक काय आहे?',
          kn: 'ನಿಮ್ಮ ಪಡಿತರ ಚೀಟಿ (ರೇಷನ್ ಕಾರ್ಡ್) ಸಂಖ್ಯೆ ಅಥವಾ ಅರ್ಜಿ ಸಂಖ್ಯೆ ಏನು?',
          ml: 'നിങ്ങളുടെ റേഷൻ കാർഡ് നമ്പർ അല്ലെങ്കിൽ അപേക്ഷാ നമ്പർ എന്താണ്?',
          gu: 'તમારો રેશન કાર્ડ નંબર અથવા અરજી નંબર શું છે?',
          pa: 'ਤੁਹਾਡਾ ਰਾਸ਼ਨ ਕਾਰਡ ਨੰਬਰ ਜਾਂ ਅਰਜ਼ੀ ਨੰਬਰ ਕੀ ਹੈ?',
          or: 'ଆପଣଙ୍କ ରେସନ କାର୍ଡ ନମ୍ବର କିମ୍ବା ଆବେଦନ ନମ୍ବର କଣ?',
          as: 'আপোনাৰ ৰেচন কাৰ্ড নম্বৰ বা আবেদন নম্বৰ কি?',
          ur: 'آپ کا راشن کارڈ نمبر یا درخواست نمبر کیا ہے؟',
        },
      },
      COMMON_ISSUE_FIELD,
    ],
  },

  land_record_correction: {
    docType: 'land_record_correction',
    label: 'Land Record Correction',
    officeTitle: 'Tehsildar',
    officeReason:
      'Land record corrections, Khata/Khasra entries, and mutation orders fall under the local Tehsildar / Revenue Circle Officer.',
    typicalPlace: 'Tehsil / Taluka Revenue Office (Revenue Circle Office)',
    onlineNote:
      'Submit in person at the Tehsil office, or check your state Bhulekh / land records portal through your nearest Common Service Centre (CSC).',
    keywords: /land|जमीन|ज़मीन|जमिनी|khasra|khatauni|khata|patta|pattai|jamabandi|mutation|दाखिल\s*खारिज|भूमि|खसरा|खतौनी|tehsil|நிலம்|பட்டா|சர்வே|জমি|భూమి|ಭೂಮಿ|ಜಮೀನು|ಪಹಣಿ|ಆರ್‌ಟಿಸಿ|ഭൂമി|സ്ഥലം|പട്ടയം|જમીન|ખાતા|સર્વે|ਜ਼ਮੀਨ|ਜਮੀਨ|ਇੰਤਕਾਲ|ଜମି|ପଟ୍ଟା|ମାଟି|মাটি|জমী|زمین|اراضی|پٹہ|کھاتہ/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'land_ref',
        label: 'Khata / Khasra / Plot No.',
        labelPattern: /khata|khasra|survey|plot|patta|land\s*(id|no|ref)|खसरा|खतौनी/i,
        questions: {
          hi: 'आपकी ज़मीन का खाता, खसरा या सर्वे नंबर क्या है?',
          en: 'What is your land Khata, Khasra, or Survey number?',
          ta: 'உங்கள் நிலத்தின் பட்டா அல்லது சர்வே எண் என்ன?',
          bn: 'আপনার জমির খতিয়ান বা দাগ নম্বর কী?',
          te: 'మీ భూమి యొక్క ఖాతా లేదా సర్వే నంబర్ ఏమిటి?',
          mr: 'तुमच्या जमिनीचा सातबारा, गट किंवा सर्व्हे क्रमांक काय आहे?',
          kn: 'ನಿಮ್ಮ ಜಮೀನಿನ ಖಾತಾ, ಪಹಣಿ ಅಥವಾ ಸರ್ವೆ ಸಂಖ್ಯೆ ಏನು?',
          ml: 'നിങ്ങളുടെ ഭൂമിയുടെ സർവേ നമ്പർ അല്ലെങ്കിൽ തണ്ടപ്പേർ നമ്പർ എന്താണ്?',
          gu: 'તમારી જમીનનો ખાતા, ખસરા કે સર્વે નંબર શું છે?',
          pa: 'ਤੁਹਾਡੀ ਜ਼ਮੀਨ ਦਾ ਖਾਤਾ, ਖਸਰਾ ਜਾਂ ਸਰਵੇ ਨੰਬਰ ਕੀ ਹੈ?',
          or: 'ଆପଣଙ୍କ ଜମିର ଖାତା, ଖତିଆନ ବା ପ୍ଲଟ୍ ନମ୍ବର କଣ?',
          as: 'আপোনাৰ মাটিৰ খাটা, পট্টা বা দাগ নম্বৰ কি?',
          ur: 'آپ کی زمین کا کھاتہ، خسرہ یا سروے نمبر کیا ہے؟',
        },
      },
      COMMON_ISSUE_FIELD,
    ],
  },

  wage_complaint: {
    docType: 'wage_complaint',
    label: 'Wage / MGNREGA Complaint',
    officeTitle: 'Block Development Officer (BDO)',
    officeReason:
      'MGNREGA job card payments and rural wage disputes are overseen by the Block Development Officer (BDO) / Programme Officer.',
    typicalPlace: 'Block Development Office (BDO) / Gram Panchayat Office',
    onlinePortal: {
      name: 'CPGRAMS Public Grievance Portal',
      url: 'https://pgportal.gov.in/',
    },
    onlineNote:
      'Wage grievances can also be filed online via CPGRAMS or tracked at the Block / Gram Panchayat office.',
    keywords: /mgnrega|nrega|मनरेगा|नरेगा|job\s*card|wage|मजदूरी|मज़दूरी|unpaid\s*work|muster\s*roll|दिहाड़ी|sambalam|சம்பளம்|வேலை\s*அட்டை|కూలి|মজুরি|కూలీ|ಕೂಲಿ|ಸಂಬಳ|കൂലി|വേതനം|મજૂરી|ਮਜ਼ਦੂਰੀ|ਮਨਰੇਗਾ|ମଜୁରି|ମନରେଗା|মজুৰি|مزدوری|اجرت/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'job_card_id',
        label: 'Job Card / Work Reference',
        labelPattern: /job\s*card|work\s*(id|ref)|employer|muster|जॉब\s*कार्ड/i,
        questions: {
          hi: 'आपका मनरेगा जॉब कार्ड नंबर या काम की जगह का नाम क्या है?',
          en: 'What is your MGNREGA Job Card number or workplace reference?',
          ta: 'உங்கள் மகாத்மா காந்தி ஊரக வேலை அட்டை எண் அல்லது பணியிடம் என்ன?',
          bn: 'আপনার মনরেগা জব কার্ড নম্বর বা কাজের জায়গার নাম কী?',
          te: 'మీ ఉపాధి హామీ జాబ్ కార్డు నంబర్ లేదా పని ప్రదేశం ఏమిటి?',
          mr: 'तुमचा मनरेगा जॉब कार्ड क्रमांक किंवा कामाचे ठिकाण कोणते आहे?',
          kn: 'ನಿಮ್ಮ ನರೇಗಾ ಜಾಬ್ ಕಾರ್ಡ್ ಸಂಖ್ಯೆ ಅಥವಾ ಕೆಲಸದ ಸ್ಥಳದ ಹೆಸರು ಏನು?',
          ml: 'നിങ്ങളുടെ തൊഴിലുറപ്പ് ജോബ് കാർഡ് നമ്പർ അല്ലെങ്കിൽ ജോലി സ്ഥലം എന്താണ്?',
          gu: 'તમારો મનરેગા જોબ કાર્ડ નંબર અથવા કામનું સ્થળ શું છે?',
          pa: 'ਤੁਹਾਡਾ ਮਨਰੇਗਾ ਜੌਬ ਕਾਰਡ ਨੰਬਰ ਜਾਂ ਕੰਮ ਵਾਲੀ ਥਾਂ ਦਾ ਨਾਮ ਕੀ ਹੈ?',
          or: 'ଆପଣଙ୍କ ମନରେଗା ଜବ୍ କାର୍ଡ ନମ୍ବର କିମ୍ବା କାମ ସ୍ଥାନର ନାମ କଣ?',
          as: 'আপোনাৰ মনৰেগা জব কাৰ্ড নম্বৰ বা কামৰ ঠাইৰ নাম কি?',
          ur: 'آپ کا منریگا جاب کارڈ نمبر یا کام کی جگہ کا نام کیا ہے؟',
        },
      },
      COMMON_ISSUE_FIELD,
    ],
  },

  public_grievance: {
    docType: 'public_grievance',
    label: 'Public Grievance',
    officeTitle: 'District Magistrate / Collector',
    officeReason:
      'General civic infrastructure, PM-KISAN, water, electricity, road, and cross-departmental public grievances are escalated to the District Collector.',
    typicalPlace: 'District Collectorate (Jan Sunwai / Collector Office)',
    onlinePortal: {
      name: 'CPGRAMS Public Grievance Portal',
      url: 'https://pgportal.gov.in/',
    },
    onlineNote:
      'Public grievances can also be filed online anytime on CPGRAMS (pgportal.gov.in) or via your state grievance portal.',
    keywords: /pm[\s-]*kisan|पीएम\s*किसान|cpgrams|water|पानी|thanni|தண்ணீர்|handpump|road|सड़क|சாலை|electricity|बिजली|மின்சாரம்|drain|नाली|street\s*light|grievance|शिकायत|ನೀರು|ರಸ್ತೆ|ವಿದ್ಯುತ್|വെള്ളം|റോഡ്|വൈദ്യുതി|પાણી|રસ્તો|વીજળી|ਪਾਣੀ|ਸੜਕ|ਬਿਜਲੀ|ପାଣି|ରାସ୍ତା|ବିଜୁଳି|পানী|ৰাস্তা|বিদ্যুৎ|پانی|سڑک|بجلی|شکایت/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      COMMON_ISSUE_FIELD,
    ],
  },

  police_complaint: {
    docType: 'police_complaint',
    label: 'Police Complaint',
    officeTitle: 'Station House Officer (SHO)',
    officeReason:
      'Local law-and-order incidents, missing property, and non-emergency complaints are lodged first with the jurisdictional Station House Officer (SHO).',
    typicalPlace: 'Local Police Station (Thana) in your area',
    onlineNote:
      'Submit in person at your local Police Station (and collect a stamped receiving copy). For online cyber fraud only, report at cybercrime.gov.in.',
    keywords: /police|पुलिस|\bfir\b|थाना|thana|theft|चोरी|stolen|harass|fraud|धोखाधड़ी|cheating|ಪೊಲೀಸ್|ಕಳ್ಳತನ|പോലീസ്|മോഷണം|પોલીસ|ચોરી|ਪੁਲਿਸ|ਚੋਰੀ|ପୋଲିସ|ଚୋରି|পুলিচ|چوری|پولیس|تھانہ/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'incident_date',
        label: 'Incident Date',
        labelPattern: /incident\s*date|date|when|since|तारीख|कब/i,
        questions: {
          hi: 'यह घटना किस तारीख को हुई थी?',
          en: 'On what date did this incident happen?',
          ta: 'இந்த சம்பவம் எந்தத் தேதியில் நடந்தது?',
          bn: 'এই ঘটনাটি কোন তারিখে ঘটেছিল?',
          te: 'ఈ సంఘటన ఏ తేదీన జరిగింది?',
          mr: 'ही घटना कोणत्या तारखेला घडली?',
          kn: 'ಈ ಘಟನೆ ಯಾವ ದಿನಾಂಕದಂದು ನಡೆಯಿತು?',
          ml: 'ഈ സംഭവം ഏത് തീയതിയിലാണ് നടന്നത്?',
          gu: 'આ ઘટના કઈ તારીખે બની હતી?',
          pa: 'ਇਹ ਘਟਨਾ ਕਿਸ ਤਾਰੀਖ਼ ਨੂੰ ਵਾਪਰੀ ਸੀ?',
          or: 'ଏହି ଘଟଣା କେଉଁ ତାରିଖରେ ଘଟିଥିଲା?',
          as: 'এই ঘটনাটো কোন তাৰিখে ঘটিছিল?',
          ur: 'یہ واقعہ کس تاریخ کو پیش آیا تھا؟',
        },
      },
      COMMON_ISSUE_FIELD,
    ],
  },

  consumer_complaint: {
    docType: 'consumer_complaint',
    label: 'Consumer Complaint',
    officeTitle: 'District Consumer Commission / Grievance Officer',
    officeReason:
      'Defective goods, overcharging, and denied refunds are addressed to the Seller Grievance Officer or District Consumer Commission.',
    typicalPlace: 'District Consumer Disputes Redressal Commission',
    onlinePortal: {
      name: 'National Consumer Helpline (NCH)',
      url: 'https://consumerhelpline.gov.in/',
    },
    onlineNote:
      'You can file a consumer grievance online on National Consumer Helpline (consumerhelpline.gov.in) or call 1915.',
    keywords: /consumer|refund|defective|warranty|overcharg|billing|telecom|gas\s*cylinder|ग्राहक|रिफंड|ಗ್ರಾಹಕ|ഉപഭോക്തൃ|ગ્રાહક|ਖਪਤਕਾਰ|ଗ୍ରାହକ|গ্ৰাহক|صارف|ریفنڈ/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'bill_ref',
        label: 'Company / Bill Reference',
        labelPattern: /company|seller|shop|bill|invoice|order|receipt|कंपनी|बिल/i,
        questions: {
          hi: 'कंपनी या दुकान का नाम और बिल नंबर क्या है?',
          en: 'What is the company or shop name and bill/order number?',
          ta: 'நிறுவனம் அல்லது கடையின் பெயர் மற்றும் ரசீது எண் என்ன?',
          bn: 'কোম্পানি বা দোকানের নাম ও বিলের নম্বর কী?',
          te: 'కంపెనీ లేదా దుకాణం పేరు మరియు బిల్లు నంబర్ ఏమిటి?',
          mr: 'कंपनी किंवा दुकानाचे नाव आणि बिल क्रमांक काय आहे?',
          kn: 'ಕಂಪನಿ ಅಥವಾ ಅಂಗಡಿಯ ಹೆಸರು ಮತ್ತು ಬಿಲ್ ಸಂಖ್ಯೆ ಏನು?',
          ml: 'കമ്പനിയുടെയോ കടയുടെയോ പേരും ബിൽ നമ്പറും എന്താണ്?',
          gu: 'કંપની કે દુકાનનું નામ અને બિલ નંબર શું છે?',
          pa: 'ਕੰਪਨੀ ਜਾਂ ਦੁਕਾਨ ਦਾ ਨਾਮ ਅਤੇ ਬਿੱਲ ਨੰਬਰ ਕੀ ਹੈ?',
          or: 'କମ୍ପାନୀ ବା ଦୋକାନର ନାମ ଏବଂ ବିଲ୍ ନମ୍ବର କଣ?',
          as: 'কোম্পানী বা দোকানৰ নাম আৰু বিল নম্বৰ কি?',
          ur: 'کمپنی یا دکان کا نام اور بل نمبر کیا ہے؟',
        },
      },
      COMMON_ISSUE_FIELD,
    ],
  },

  bank_complaint: {
    docType: 'bank_complaint',
    label: 'Bank Complaint',
    officeTitle: 'Branch Manager',
    officeReason:
      'Account holds, failed transfers, KYC updates, and passbook issues are resolved first by the bank Branch Manager.',
    typicalPlace: 'Your Home Bank Branch (Branch Manager desk)',
    onlinePortal: {
      name: 'RBI Complaint Management System (CMS)',
      url: 'https://cms.rbi.org.in/',
    },
    onlineNote:
      'Submit at your bank branch first and take a dated receipt. If unresolved after 30 days, file online on the RBI CMS portal.',
    keywords: /bank|बैंक|branch|passbook|atm|upi|kyc|deducted|खाता|loan|क्रेडिट|ಬ್ಯಾಂಕ್|ಖಾತೆ|ബാങ്ക്|അക്കൗണ്ട്|બેંક|ખાતું|ਬੈਂਕ|ਖਾਤਾ|ବ୍ୟାଙ୍କ|ଖାତা|বেংক|بینک|کھاتہ/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'bank_ref',
        label: 'Bank & Branch Name',
        labelPattern: /bank|branch|account\s*last|ifsc|बैंक|शाखा/i,
        questions: {
          hi: 'आपके बैंक और शाखा (ब्रांच) का नाम क्या है? (पूरा खाता नंबर न बताएं)',
          en: 'What is your bank and branch name? (Please do not share your full account number.)',
          ta: 'உங்கள் வங்கி மற்றும் கிளையின் பெயர் என்ன? (முழு கணக்கு எண்ணைச் சொல்ல வேண்டாம்)',
          bn: 'আপনার ব্যাংক ও শাখার নাম কী? (সম্পূর্ণ অ্যাকাউন্ট নম্বর বলবেন না)',
          te: 'మీ బ్యాంకు మరియు బ్రాంచ్ పేరు ఏమిటి? (పూర్తి ఖాతా నంబర్ చెప్పకండి)',
          mr: 'तुमच्या बँकेचे आणि शाखेचे नाव काय आहे? (पूर्ण खाते क्रमांक सांगू नका)',
          kn: 'ನಿಮ್ಮ ಬ್ಯಾಂಕ್ ಮತ್ತು ಶಾಖೆಯ ಹೆಸರು ಏನು? (ದಯವಿಟ್ಟು ಪೂರ್ಣ ಖಾತೆ ಸಂಖ್ಯೆ ಹೇಳಬೇಡಿ)',
          ml: 'നിങ്ങളുടെ ബാങ്കിന്റെയും ശാഖയുടെയും പേര് എന്താണ്? (മുഴുവൻ അക്കൗണ്ട് നമ്പർ പറയേണ്ടതില്ല)',
          gu: 'તમારી બેંક અને શાખાનું નામ શું છે? (કૃપા કરીને પૂરો ખાતા નંબર ન જણાવો)',
          pa: 'ਤੁਹਾਡੇ ਬੈਂਕ ਅਤੇ ਸ਼ਾਖਾ ਦਾ ਨਾਮ ਕੀ ਹੈ? (ਪੂਰਾ ਖਾਤਾ ਨੰਬਰ ਨਾ ਦੱਸੋ)',
          or: 'ଆପଣଙ୍କ ବ୍ୟାଙ୍କ ଏବଂ ଶାଖାର ନାମ କଣ? (ଦୟାକରି ସମ୍ପୂର୍ଣ୍ଣ ଆକାଉଣ୍ଟ ନମ୍ବର କୁହନ୍ତୁ ନାହିଁ)',
          as: 'আপোনাৰ বেংক আৰু শাখাৰ নাম কি? (সম্পূৰ্ণ একাউণ্ট নম্বৰ নক’ব)',
          ur: 'آپ کے بینک اور برانچ کا نام کیا ہے؟ (براہِ کرم مکمل اکاؤنٹ نمبر نہ بتائیں)',
        },
      },
      COMMON_ISSUE_FIELD,
    ],
  },

  scholarship_appeal: {
    docType: 'scholarship_appeal',
    label: 'Scholarship Appeal',
    officeTitle: 'District Welfare / Education Officer',
    officeReason:
      'Pending pre-matric and post-matric student scholarships are processed by the District Welfare / Education Officer.',
    typicalPlace: 'District Collectorate / District Welfare or Education Office',
    onlinePortal: {
      name: 'National Scholarship Portal (NSP)',
      url: 'https://scholarships.gov.in/',
    },
    onlineNote:
      'Check status on National Scholarship Portal (scholarships.gov.in) or escalate pending disbursements via CPGRAMS (pgportal.gov.in).',
    keywords: /scholarship|छात्रवृत्ति|stipend|school|college|student|matric|फीस|ವಿದ್ಯಾರ್ಥಿವೇತನ|സ്കോളർഷിപ്പ്|શિષ્યવૃત્તિ|ਵਜ਼ੀਫ਼ਾ|ବୃତ୍ତି|জলপানি|وظیفہ|اسکالرشپ/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'scholarship_id',
        label: 'Scholarship Application ID',
        labelPattern: /scholarship|application\s*id|registration|school|college|छात्रवृत्ति/i,
        questions: {
          hi: 'आपकी छात्रवृत्ति आवेदन संख्या या स्कूल/कॉलेज का नाम क्या है?',
          en: 'What is your scholarship application ID or school/college name?',
          ta: 'உங்கள் கல்வி உதவித்தொகை விண்ணப்ப எண் அல்லது பள்ளி/கல்லூரி பெயர் என்ன?',
          bn: 'আপনার বৃত্তির আবেদন নম্বর বা স্কুল/কলেজের নাম কী?',
          te: 'మీ స్కాలర్‌షిప్ దరఖాస్తు ఐడి లేదా పాఠశాల/కళాశాల పేరు ఏమిటి?',
          mr: 'तुमचा शिष्यवृत्ती अर्ज क्रमांक किंवा शाळा/महाविद्यालयाचे नाव काय आहे?',
          kn: 'ನಿಮ್ಮ ವಿದ್ಯಾರ್ಥಿವೇತನ ಅರ್ಜಿ ಸಂಖ್ಯೆ ಅಥವಾ ಶಾಲೆ/ಕಾಲೇಜಿನ ಹೆಸರು ಏನು?',
          ml: 'നിങ്ങളുടെ സ്കോളർഷിപ്പ് അപേക്ഷാ നമ്പർ അല്ലെങ്കിൽ സ്കൂൾ/കോളേജിന്റെ പേര് എന്താണ്?',
          gu: 'તમારો શિષ્યવૃત્તિ અરજી નંબર અથવા શાળા/કોલેજનું નામ શું છે?',
          pa: 'ਤੁਹਾਡੀ ਵਜ਼ੀਫ਼ਾ ਅਰਜ਼ੀ ਨੰਬਰ ਜਾਂ ਸਕੂਲ/ਕਾਲਜ ਦਾ ਨਾਮ ਕੀ ਹੈ?',
          or: 'ଆପଣଙ୍କ ବୃତ୍ତି ଆବେଦନ ନମ୍ବର କିମ୍ବା ସ୍କୁଲ/କଲେଜର ନାମ କଣ?',
          as: 'আপোনাৰ জলপানি আবেদন নম্বৰ বা স্কুল/কলেজৰ নাম কি?',
          ur: 'آپ کا اسکالرشپ درخواست نمبر یا اسکول/کالج کا نام کیا ہے؟',
        },
      },
      COMMON_ISSUE_FIELD,
    ],
  },

  health_service_complaint: {
    docType: 'health_service_complaint',
    label: 'Health Service Complaint',
    officeTitle: 'Chief Medical Officer (CMO)',
    officeReason:
      'Government hospital care, medicine shortages, and Ayushman Bharat service issues are overseen by the Chief Medical Officer (CMO).',
    typicalPlace: 'CMO Office / District Government Hospital',
    onlinePortal: {
      name: 'CPGRAMS Public Grievance Portal',
      url: 'https://pgportal.gov.in/',
    },
    onlineNote:
      'Submit at the CMO / Hospital Medical Superintendent office, or file online via CPGRAMS (pgportal.gov.in).',
    keywords: /hospital|अस्पताल|doctor|डॉक्टर|medicine|दवा|health|स्वास्थ्य|ayushman|आयुष्मान|phc|chc|clinic|ಆಸ್ಪತ್ರೆ|ವೈದ್ಯ|ആശുപത്രി|മരുന്ന്|હોસ્પિટલ|દવા|ਹਸਪਤਾਲ|ਦਵਾਈ|ଡାକ୍ତରଖାନା|ଔଷଧ|চিকিৎসালয়|ঔষধ|ہسپتال|دوائی|ڈاکٹر/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      {
        key: 'hospital_name',
        label: 'Hospital / Health Centre',
        labelPattern: /hospital|clinic|phc|chc|centre|center|अस्पताल/i,
        questions: {
          hi: 'यह किस सरकारी अस्पताल या स्वास्थ्य केंद्र से जुड़ी समस्या है?',
          en: 'Which government hospital or health centre is this regarding?',
          ta: 'இது எந்த அரசு மருத்துவமனை அல்லது சுகாதார நிலையம் தொடர்பானது?',
          bn: 'এটি কোন সরকারি হাসপাতাল বা স্বাস্থ্য কেন্দ্র সংক্রান্ত সমস্যা?',
          te: 'ఇది ఏ ప్రభుత్వ ఆసుపత్రి లేదా ఆరోగ్య కేంద్రానికి సంబంధించినది?',
          mr: 'ही समस्या कोणत्या सरकारी रुग्णालयाशी किंवा आरोग्य केंद्राशी संबंधित आहे?',
          kn: 'ಇದು ಯಾವ ಸರ್ಕಾರಿ ಆಸ್ಪತ್ರೆ ಅಥವಾ ಆರೋಗ್ಯ ಕೇಂದ್ರಕ್ಕೆ ಸಂബന്ധಿಸಿದೆ?',
          ml: 'ഇത് ഏത് സർക്കാർ ആശുപത്രിയോ ആരോഗ്യ കേന്ദ്രമോ സംബന്ധിച്ചാണ്?',
          gu: 'આ કઈ સરકારી હોસ્પિટલ કે આરોગ્ય કેન્દ્રને લગતી સમસ્યા છે?',
          pa: 'ਇਹ ਕਿਸ ਸਰਕਾਰੀ ਹਸਪਤਾਲ ਜਾਂ ਸਿਹਤ ਕੇਂਦਰ ਨਾਲ ਸਬੰਧਤ ਸਮੱਸਿਆ ਹੈ?',
          or: 'ଏହା କେଉଁ ସରକାରୀ ଡାକ୍ତରଖାନା ବା ସ୍ୱାସ୍ଥ୍ୟ କେନ୍ଦ୍ର ସହ ଜଡିତ?',
          as: 'এইটো কোনখন চৰকাৰী চিকিৎসালয় বা স্বাস্থ্য কেন্দ্ৰৰ সৈতে জড়িত?',
          ur: 'یہ کس سرکاری ہسپتال یا صحت مرکز سے متعلق مسئلہ ہے؟',
        },
      },
      COMMON_ISSUE_FIELD,
    ],
  },

  other_application: {
    docType: 'other_application',
    label: 'Civic Application',
    officeTitle: 'Sub-Divisional Magistrate (SDM)',
    officeReason:
      'General citizen petitions and certificates without a single line department are directed to the Sub-Divisional Magistrate (SDM).',
    typicalPlace: 'Sub-Divisional Office (SDM / Tehsil Complex)',
    onlineNote:
      'Ask at your SDM / Tehsil counter or nearest Common Service Centre (CSC) if an online state e-District form is needed.',
    keywords: /certificate|प्रमाण\s*पत्र|income|caste|domicile|birth|death|application|अर्ज़ी|ಪ್ರಮಾಣಪತ್ರ|സർട്ടിഫിക്കറ്റ്|પ્રમાણપત્ર|ਸਰਟੀਫਿਕੇਟ|ପ୍ରମାଣପତ୍ର|প্ৰমাণপত্ৰ|سرٹیفکیٹ|درخواست/i,
    requiredFields: [
      COMMON_NAME_FIELD,
      COMMON_LOCATION_FIELD,
      COMMON_ISSUE_FIELD,
    ],
  },
};

export const ROUTING_DETECTION_ORDER: DocType[] = [
  'rti_application',
  'pension_complaint',
  'ration_card_request',
  'land_record_correction',
  'wage_complaint',
  'police_complaint',
  'bank_complaint',
  'health_service_complaint',
  'scholarship_appeal',
  'consumer_complaint',
  'public_grievance',
  'other_application',
];

export function detectDocTypeFromRoutingTable(text: string): DocType {
  for (const docType of ROUTING_DETECTION_ORDER) {
    if (OFFICE_ROUTING_TABLE[docType].keywords.test(text)) {
      return docType;
    }
  }
  return 'public_grievance';
}

// ─────────────────────────────────────────────────────────────────────────────
// State-Specific Office Routing Registry (Single Data File)
// Add new states directly to STATE_ROUTING_REGISTRY — no code changes required.
// ─────────────────────────────────────────────────────────────────────────────

export type OfficeLevel = 'village' | 'taluk' | 'block' | 'district' | 'state';
export type SubDistrictTerm = 'Taluk' | 'Block' | 'Tehsil';

export interface StateOfficeRoutingEntry {
  officerDesignation: string;
  departmentName: string;
  officeLevel: OfficeLevel;
  /**
   * Lines rendered directly beneath "To," when addressing the letter.
   * Tokens: {village}, {taluk}, {block}, {tehsil}, {district}, {state},
   * {rtiDepartment}, {bankBranch}, {policeStation}, {hospital}.
   */
  addressLines: string[];
  /** Optional "Through: ..." lower-officer proper-channel line when required by state process. */
  throughChannel: string | null;
  /** True when the routing requires taluk/block/tehsil to address the office accurately. */
  needsSubDistrict?: boolean;
  subDistrictTerm?: SubDistrictTerm;
  typicalPlace: string;
  onlinePortal?: OnlinePortalSpec;
  onlineNote: string;
  reason: string;
  source: string;
}

export interface StateRoutingConfig {
  stateCode: string;
  stateName: string;
  defaultSubDistrictTerm: SubDistrictTerm;
  /** Matches the state name, major districts, and cities (English + native script). */
  matchPattern: RegExp;
  entries: Record<DocType, StateOfficeRoutingEntry>;
}

export const CSC_CONFIRMATION_NOTE =
  'Please confirm the exact office at your nearest Common Service Centre (CSC).';

export const STATE_ROUTING_REGISTRY: Record<string, StateRoutingConfig> = {
  KA: {
    stateCode: 'KA',
    stateName: 'Karnataka',
    defaultSubDistrictTerm: 'Taluk',
    matchPattern:
      /\b(?:karnataka|bengaluru|bangalore|tumakuru|tumkur|mysuru|mysore|mangaluru|mangalore|hubballi|hubli|dharwad|belagavi|belgaum|kalaburagi|gulbarga|ballari|bellary|vijayapura|bijapur|shivamogga|shimoga|davanagere|davangere|udupi|mandya|hassan|kolar|raichur|bidar|chitradurga|chikmagalur|chikkamagaluru|kodagu|bagalkot|gadag|haveri|koppal|yadgir|chamarajanagar|chikkaballapur|ramanagara|uttara\s+kannada|dakshina\s+kannada)\b|ಕರ್ನಾಟಕ|ಬೆಂಗಳೂರು|ತುಮಕೂರು|ಮೈಸೂರು|ಮಂಗಳೂರು|ಹುಬ್ಬಳ್ಳಿ|ಧಾರವಾಡ|ಬೆಳಗಾವಿ|ಕಲಬುರಗಿ/i,
    entries: {
      pension_complaint: {
        officerDesignation: 'The Tahsildar (Social Security & Pensions)',
        departmentName:
          'Directorate of Social Security and Pensions (Revenue Department), Government of Karnataka',
        officeLevel: 'taluk',
        addressLines: [
          'The Tahsildar,',
          'Taluk Office (Social Security & Pensions), {taluk},',
          '{district} District, Karnataka.',
        ],
        throughChannel:
          'The Revenue Inspector / Village Accountant (Atalji Janasnehi Kendra – Nadakacheri)',
        needsSubDistrict: true,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'Taluk Office / Atalji Janasnehi Kendra (Nadakacheri)',
        onlinePortal: {
          name: 'Seva Sindhu / DSSP Karnataka',
          url: 'https://sevasindhu.karnataka.gov.in/',
        },
        onlineNote:
          'Karnataka Sandhya Suraksha, Old-Age, Widow, and Disability pensions are handled via Nadakacheri / Seva Sindhu (sevasindhu.karnataka.gov.in) or Taluk Office.',
        reason:
          'In Karnataka, social security pensions (Sandhya Suraksha, OAP, Widow, Disability) are sanctioned and verified at the taluk level by the Tahsildar under the Directorate of Social Security and Pensions (Revenue Dept.).',
        source:
          'Directorate of Social Security and Pensions (DSSP), Revenue Department, Govt. of Karnataka (dssp.kar.nic.in)',
      },
      rti_application: {
        officerDesignation: 'The Public Information Officer (PIO)',
        departmentName: '{rtiDepartment}, Government of Karnataka',
        officeLevel: 'district',
        addressLines: [
          'The Public Information Officer (PIO),',
          '{rtiDepartment},',
          '{district} District, Karnataka.',
        ],
        throughChannel: null,
        needsSubDistrict: false,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'PIO Desk at the concerned Karnataka State Department office',
        onlinePortal: {
          name: 'Karnataka RTI Online',
          url: 'https://rtionline.karnataka.gov.in/',
        },
        onlineNote:
          'State RTI requests in Karnataka can be filed online at rtionline.karnataka.gov.in or submitted directly to the department PIO with ₹10 fee.',
        reason:
          'Under Section 6(1) of the RTI Act, 2005 and Karnataka RTI Rules, information requests go directly to the Public Information Officer (PIO) of the concerned state department.',
        source:
          'Karnataka Right to Information Rules, 2005 & Dept. of Personnel and Administrative Reforms (DPAR), Govt. of Karnataka',
      },
      ration_card_request: {
        officerDesignation: 'The Tahsildar / Food Shirastedar',
        departmentName:
          'Department of Food, Civil Supplies and Consumer Affairs (Ahara), Government of Karnataka',
        officeLevel: 'taluk',
        addressLines: [
          'The Tahsildar (Food & Civil Supplies Branch),',
          'Taluk Office, {taluk},',
          '{district} District, Karnataka.',
        ],
        throughChannel: 'The Food Inspector, {taluk} Taluk',
        needsSubDistrict: true,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'Food Branch at the Taluk Office (Food Shirastedar / Food Inspector desk)',
        onlinePortal: {
          name: 'Ahara Karnataka Portal',
          url: 'https://ahara.kar.nic.in/',
        },
        onlineNote:
          'Ration card corrections, member additions/deletions, and PDS rice grievances in Karnataka can also be tracked on Ahara (ahara.kar.nic.in) or via Grama One / Bangalore One.',
        reason:
          'In Karnataka, taluk-level ration card member updates and fair price shop complaints are processed by the Food Branch (Food Shirastedar / Tahsildar) under the Food, Civil Supplies & Consumer Affairs Dept.',
        source:
          'Department of Food, Civil Supplies and Consumer Affairs, Govt. of Karnataka (ahara.kar.nic.in)',
      },
      land_record_correction: {
        officerDesignation: 'The Tahsildar',
        departmentName:
          'Revenue Department (Bhoomi Land Records), Government of Karnataka',
        officeLevel: 'taluk',
        addressLines: [
          'The Tahsildar,',
          'Taluk Office (Bhoomi Section), {taluk},',
          '{district} District, Karnataka.',
        ],
        throughChannel:
          'The Village Accountant / Revenue Inspector (Hobli Nadakacheri)',
        needsSubDistrict: true,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'Bhoomi Counter at the Taluk Office / Hobli Nadakacheri',
        onlinePortal: {
          name: 'Bhoomi Online Karnataka',
          url: 'https://landrecords.karnataka.gov.in/',
        },
        onlineNote:
          'RTC (Pahani) and mutation status can be checked on Bhoomi Online (landrecords.karnataka.gov.in) or submitted at the Taluk Office Bhoomi counter.',
        reason:
          'In Karnataka, RTC (Pahani) corrections and land mutation orders under the Karnataka Land Revenue Act are processed by the jurisdictional Taluk Tahsildar after Hobli Revenue Inspector verification.',
        source:
          'Revenue Department (Bhoomi / Karnataka Land Revenue Act, 1964), Govt. of Karnataka',
      },
      wage_complaint: {
        officerDesignation: 'The Executive Officer (Taluk Panchayat)',
        departmentName:
          'Rural Development and Panchayat Raj (RDPR) Department, Government of Karnataka',
        officeLevel: 'taluk',
        addressLines: [
          'The Executive Officer (Programme Officer – MGNREGA),',
          'Taluk Panchayat Office, {taluk},',
          '{district} District, Karnataka.',
        ],
        throughChannel: 'The Panchayat Development Officer (PDO), Gram Panchayat',
        needsSubDistrict: true,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'Taluk Panchayat Office (MGNREGA Desk) / Gram Panchayat Office',
        onlinePortal: {
          name: 'RDPR Karnataka / Janaspandana',
          url: 'https://ipgrs.karnataka.gov.in/',
        },
        onlineNote:
          'MGNREGA unpaid wage complaints in Karnataka can be handed to the Taluk Panchayat Executive Officer (via the Gram Panchayat PDO) or filed online on Janaspandana (ipgrs.karnataka.gov.in).',
        reason:
          'In Karnataka, the Executive Officer of the Taluk Panchayat serves as the statutory MGNREGA Programme Officer overseeing Gram Panchayat muster rolls and wage disbursements.',
        source:
          'Rural Development and Panchayat Raj (RDPR) Department, Govt. of Karnataka (MGNREGA Programme Officer norms)',
      },
      public_grievance: {
        officerDesignation: 'The Deputy Commissioner',
        departmentName:
          "Office of the Deputy Commissioner (District Administration), Government of Karnataka",
        officeLevel: 'district',
        addressLines: [
          'The Deputy Commissioner,',
          "Deputy Commissioner's Office,",
          '{district} District, Karnataka.',
        ],
        throughChannel: null,
        needsSubDistrict: false,
        subDistrictTerm: 'Taluk',
        typicalPlace: "Deputy Commissioner's Office (DC Office / Janaspandana Desk)",
        onlinePortal: {
          name: 'Janaspandana – iPGRS Karnataka',
          url: 'https://ipgrs.karnataka.gov.in/',
        },
        onlineNote:
          'General public grievances in Karnataka can also be lodged online on Janaspandana (ipgrs.karnataka.gov.in) or by calling 1902.',
        reason:
          'In Karnataka, the district head is designated Deputy Commissioner (DC), who oversees cross-departmental civic grievances and Janaspandana redressal.',
        source:
          'Department of Personnel and Administrative Reforms (e-Governance), Govt. of Karnataka (Janaspandana iPGRS)',
      },
      police_complaint: {
        officerDesignation: 'The Police Inspector / Station House Officer (SHO)',
        departmentName: 'Karnataka State Police',
        officeLevel: 'taluk',
        addressLines: [
          'The Police Inspector / Station House Officer (SHO),',
          '{policeStation},',
          '{taluk} Taluk, {district} District, Karnataka.',
        ],
        throughChannel: null,
        needsSubDistrict: true,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'Jurisdictional Karnataka State Police Station',
        onlinePortal: {
          name: 'Karnataka State Police Citizen Portal',
          url: 'https://ksp.karnataka.gov.in/',
        },
        onlineNote:
          'Submit in person at your jurisdictional Police Station (collect a stamped acknowledgement) or check citizen e-services at ksp.karnataka.gov.in.',
        reason:
          'Local police complaints in Karnataka are lodged first with the Police Inspector / Station House Officer (SHO) of the jurisdictional police station.',
        source:
          'Karnataka State Police Citizen Services & jurisdictional station norms (ksp.karnataka.gov.in)',
      },
      consumer_complaint: {
        officerDesignation: 'The President, District Consumer Disputes Redressal Commission',
        departmentName:
          'Karnataka State Consumer Disputes Redressal Commission (Food, Civil Supplies & Consumer Affairs)',
        officeLevel: 'district',
        addressLines: [
          'The President,',
          'District Consumer Disputes Redressal Commission,',
          '{district} District, Karnataka.',
        ],
        throughChannel: null,
        needsSubDistrict: false,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'District Consumer Disputes Redressal Commission Complex',
        onlinePortal: {
          name: 'e-Daakhil Consumer Portal',
          url: 'https://edaakhil.nic.in/',
        },
        onlineNote:
          'Consumer disputes in Karnataka can be filed online via e-Daakhil (edaakhil.nic.in) or first reported on National Consumer Helpline (1915).',
        reason:
          'Defective goods, denied refunds, and service deficiencies are adjudicated by the District Consumer Disputes Redressal Commission under the Consumer Protection Act, 2019.',
        source:
          'Consumer Protection Act, 2019 & Karnataka State Consumer Disputes Redressal Commission',
      },
      bank_complaint: {
        officerDesignation: 'The Branch Manager',
        departmentName: 'Concerned Bank Branch (SLBC Karnataka)',
        officeLevel: 'taluk',
        addressLines: [
          'The Branch Manager,',
          '{bankBranch},',
          '{district} District, Karnataka.',
        ],
        throughChannel: null,
        needsSubDistrict: false,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'Your Home Bank Branch (Branch Manager Desk)',
        onlinePortal: {
          name: 'RBI Complaint Management System (CMS)',
          url: 'https://cms.rbi.org.in/',
        },
        onlineNote:
          'Submit first at your bank branch and obtain a dated receipt. If unresolved after 30 days, escalate on RBI CMS (cms.rbi.org.in).',
        reason:
          'Banking service complaints must first be submitted in writing to the home Branch Manager before escalation to the RBI Integrated Ombudsman.',
        source:
          'Reserve Bank of India Integrated Ombudsman Scheme (RB-IOS) & SLBC Karnataka',
      },
      scholarship_appeal: {
        officerDesignation: 'The Joint Director / Deputy Director (Social Welfare)',
        departmentName:
          'Social Welfare & Backward Classes Welfare Department (SSP), Government of Karnataka',
        officeLevel: 'district',
        addressLines: [
          'The Joint Director / Deputy Director,',
          'District Social Welfare Office,',
          '{district} District, Karnataka.',
        ],
        throughChannel: 'The Taluk Social Welfare Officer, {taluk}',
        needsSubDistrict: true,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'Taluk Social Welfare Office / District Social Welfare Office',
        onlinePortal: {
          name: 'Karnataka State Scholarship Portal (SSP)',
          url: 'https://ssp.postmatric.karnataka.gov.in/',
        },
        onlineNote:
          'Check e-attestation and DBT status on Karnataka SSP (ssp.postmatric.karnataka.gov.in) or submit through the Taluk Social Welfare Officer.',
        reason:
          'In Karnataka, pre-matric and post-matric scholarships on SSP are verified at the taluk office and disbursed by the District Social Welfare / Backward Classes Welfare Department.',
        source:
          'Social Welfare & Backward Classes Welfare Departments, Govt. of Karnataka (ssp.postmatric.karnataka.gov.in)',
      },
      health_service_complaint: {
        officerDesignation: 'The District Health and Family Welfare Officer (DHO)',
        departmentName:
          'Department of Health and Family Welfare Services, Government of Karnataka',
        officeLevel: 'district',
        addressLines: [
          'The District Health and Family Welfare Officer (DHO),',
          'District Health Office,',
          '{district} District, Karnataka.',
        ],
        throughChannel: 'The Taluk Health Officer (THO), {taluk}',
        needsSubDistrict: true,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'District Health Office (DHO) / Taluk Government Hospital (THO)',
        onlinePortal: {
          name: 'Janaspandana Karnataka (Health Grievance)',
          url: 'https://ipgrs.karnataka.gov.in/',
        },
        onlineNote:
          'Public hospital, PHC, and Ayushman Bharat–Arogya Karnataka complaints can also be lodged on Janaspandana (ipgrs.karnataka.gov.in) or Helpline 104.',
        reason:
          'In Karnataka, government hospitals, PHCs, and taluk health services are supervised by the District Health and Family Welfare Officer (DHO) through the Taluk Health Officer (THO).',
        source:
          'Directorate of Health and Family Welfare Services, Govt. of Karnataka',
      },
      other_application: {
        officerDesignation: 'The Tahsildar',
        departmentName:
          'Revenue Department (Atalji Janasnehi Kendra / Nadakacheri), Government of Karnataka',
        officeLevel: 'taluk',
        addressLines: [
          'The Tahsildar,',
          'Taluk Office (Nadakacheri), {taluk},',
          '{district} District, Karnataka.',
        ],
        throughChannel: 'The Revenue Inspector, {taluk} Taluk',
        needsSubDistrict: true,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'Taluk Office / Nadakacheri (Atalji Janasnehi Kendra)',
        onlinePortal: {
          name: 'Nadakacheri / Seva Sindhu Karnataka',
          url: 'https://nadakacheri.karnataka.gov.in/',
        },
        onlineNote:
          'Income, caste, domicile, and general revenue certificates in Karnataka are issued via Nadakacheri (nadakacheri.karnataka.gov.in) or Grama One.',
        reason:
          'In Karnataka, statutory certificates and general citizen revenue applications are processed at the taluk level by the Tahsildar through Nadakacheri.',
        source:
          'Revenue Department (Atalji Janasnehi Kendra / Sakala), Govt. of Karnataka',
      },
    },
  },

  TN: {
    stateCode: 'TN',
    stateName: 'Tamil Nadu',
    defaultSubDistrictTerm: 'Taluk',
    matchPattern:
      /\b(?:tamil\s*nadu|tamilnadu|chennai|madurai|coimbatore|tiruchirappalli|trichy|salem|tirunelveli|erode|vellore|thoothukudi|tuticorin|dindigul|thanjavur|kancheepuram|kanchipuram|virudhunagar|karur|namakkal|cuddalore|villupuram|tiruppur|tirupur|nagapattinam|pudukkottai|ramanathapuram|sivaganga|theni|krishnagiri|dharmapuri|nilgiris|ooty|kanyakumari|nagercoil|chengalpattu|ranipet|tirupattur|kallakurichi|tenkasi|mayiladuthurai|ariyalur|perambalur|tiruvannamalai|tiruvallur|melur|sattur|kovilpatti)\b|தமிழ்நாடு|மதுரை|சென்னை|கோயம்புத்தூர்|திருச்சி|சேலம்|திருநெல்வேலி|விருதுநகர்|மேலூர்/i,
    entries: {
      pension_complaint: {
        officerDesignation: 'The Special Tahsildar (Social Security Scheme)',
        departmentName:
          'Revenue and Disaster Management Department (Social Security Scheme), Government of Tamil Nadu',
        officeLevel: 'taluk',
        addressLines: [
          'The Special Tahsildar (Social Security Scheme),',
          'Taluk Office, {taluk},',
          '{district} District, Tamil Nadu.',
        ],
        throughChannel:
          'The Village Administrative Officer (VAO) / Revenue Inspector',
        needsSubDistrict: true,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'Social Security Scheme (SSS) Wing at the Taluk Office',
        onlinePortal: {
          name: 'Mudhalvarin Mugavari (CM Helpline 1100)',
          url: 'https://cmhelpline.tnega.org/',
        },
        onlineNote:
          'In Tamil Nadu, Old-Age (OAP), Widow, and Destitute pension complaints can be submitted at the Taluk SSS wing, at a TN e-Sevai centre, or online via Mudhalvarin Mugavari (cmhelpline.tnega.org).',
        reason:
          'In Tamil Nadu, Old-Age, Widow, and Disability pensions are sanctioned and maintained at every taluk by the Special Tahsildar (Social Security Scheme) after VAO / RI field verification.',
        source:
          'Commissionerate of Revenue Administration (Social Security Scheme – OAP/DW/DAP), Govt. of Tamil Nadu',
      },
      rti_application: {
        officerDesignation: 'The Public Information Officer (PIO)',
        departmentName: '{rtiDepartment}, Government of Tamil Nadu',
        officeLevel: 'district',
        addressLines: [
          'The Public Information Officer (PIO),',
          '{rtiDepartment},',
          '{district} District, Tamil Nadu.',
        ],
        throughChannel: null,
        needsSubDistrict: false,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'PIO Desk at the concerned Tamil Nadu State Department office',
        onlinePortal: {
          name: 'Tamil Nadu RTI Online',
          url: 'https://rtionline.tn.gov.in/',
        },
        onlineNote:
          'Tamil Nadu State RTI applications can be filed online on rtionline.tn.gov.in or submitted by post/in person with ₹10 court fee stamp.',
        reason:
          'Under Section 6(1) of the RTI Act, 2005 and Tamil Nadu RTI Rules, applications go directly to the Public Information Officer (PIO) of the department holding the record.',
        source:
          'Tamil Nadu Right to Information (Fees) Rules, 2005 & Tamil Nadu Information Commission',
      },
      ration_card_request: {
        officerDesignation: 'The Taluk Supply Officer (TSO)',
        departmentName:
          'Civil Supplies and Consumer Protection Department (TNPDS), Government of Tamil Nadu',
        officeLevel: 'taluk',
        addressLines: [
          'The Taluk Supply Officer (TSO),',
          'Taluk Office, {taluk},',
          '{district} District, Tamil Nadu.',
        ],
        throughChannel: null,
        needsSubDistrict: true,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'Taluk Supply Office (TSO) inside the Taluk Office Complex',
        onlinePortal: {
          name: 'TNPDS Smart Card Portal',
          url: 'https://www.tnpds.gov.in/',
        },
        onlineNote:
          'Smart Family Card member additions/removals and ration shop grievances can also be filed online on TNPDS (tnpds.gov.in) or via helpline 1967.',
        reason:
          'In Tamil Nadu, Family (Smart Ration) Card updates, member restoration, and Fair Price Shop complaints are handled by the Taluk Supply Officer (TSO) (or Assistant Commissioner in Chennai) under TNPDS.',
        source:
          'Civil Supplies and Consumer Protection Department, Govt. of Tamil Nadu (tnpds.gov.in)',
      },
      land_record_correction: {
        officerDesignation: 'The Tahsildar',
        departmentName:
          'Revenue and Disaster Management Department (Survey & Land Records), Government of Tamil Nadu',
        officeLevel: 'taluk',
        addressLines: [
          'The Tahsildar,',
          'Taluk Office, {taluk},',
          '{district} District, Tamil Nadu.',
        ],
        throughChannel:
          'The Village Administrative Officer (VAO) / Firka Surveyor',
        needsSubDistrict: true,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'Taluk Office (Patta / Survey Section) or TN e-Sevai Centre',
        onlinePortal: {
          name: 'Tamil Nilam / e-Services of Land Records',
          url: 'https://eservices.tn.gov.in/',
        },
        onlineNote:
          'Patta, Chitta, FMB, and Patta Name Transfer applications in Tamil Nadu can also be initiated at TN e-Sevai centres or verified on eservices.tn.gov.in.',
        reason:
          'In Tamil Nadu, Patta / Chitta corrections and land subdivision orders are issued by the jurisdictional Taluk Tahsildar based on VAO and Firka Surveyor reports.',
        source:
          'Commissionerate of Survey and Settlement & Revenue Administration, Govt. of Tamil Nadu (eservices.tn.gov.in)',
      },
      wage_complaint: {
        officerDesignation: 'The Block Development Officer (Village Panchayats)',
        departmentName:
          'Rural Development and Panchayat Raj Department (TNRD), Government of Tamil Nadu',
        officeLevel: 'block',
        addressLines: [
          'The Block Development Officer (Village Panchayats),',
          'Panchayat Union Office, {block},',
          '{district} District, Tamil Nadu.',
        ],
        throughChannel: 'The Village Panchayat Secretary / President',
        needsSubDistrict: true,
        subDistrictTerm: 'Block',
        typicalPlace: 'Panchayat Union Office (Block Development Office – BDO)',
        onlinePortal: {
          name: 'Tamil Nadu Rural Development (TNRD)',
          url: 'https://www.tnrd.tn.gov.in/',
        },
        onlineNote:
          'Submit at the Panchayat Union (BDO) office or log an MGNREGS wage grievance via Mudhalvarin Mugavari (cmhelpline.tnega.org) / 1100.',
        reason:
          'In Tamil Nadu, the Block Development Officer (Village Panchayats) at the Panchayat Union Office is the MGNREGS Programme Officer responsible for job cards and delayed rural wages.',
        source:
          'Rural Development and Panchayat Raj Department (TNRD), Govt. of Tamil Nadu',
      },
      public_grievance: {
        officerDesignation: 'The District Collector',
        departmentName:
          'District Collectorate (Public Grievance Redressal / Mudhalvarin Mugavari), Government of Tamil Nadu',
        officeLevel: 'district',
        addressLines: [
          'The District Collector,',
          'District Collectorate,',
          '{district} District, Tamil Nadu.',
        ],
        throughChannel: null,
        needsSubDistrict: false,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'District Collectorate (Monday Grievance Day Counter)',
        onlinePortal: {
          name: 'Mudhalvarin Mugavari (CM Helpline 1100)',
          url: 'https://cmhelpline.tnega.org/',
        },
        onlineNote:
          'Submit in person on Monday Public Grievance Day at the Collectorate, or file online anytime on Mudhalvarin Mugavari (cmhelpline.tnega.org).',
        reason:
          'In Tamil Nadu, civic infrastructure and cross-departmental public grievances are addressed to the District Collector through the Collectorate Grievance Cell / Mudhalvarin Mugavari.',
        source:
          'Department of Special Programme Implementation (Mudhalvarin Mugavari), Govt. of Tamil Nadu',
      },
      police_complaint: {
        officerDesignation: 'The Inspector of Police / Station House Officer (SHO)',
        departmentName: 'Tamil Nadu Police',
        officeLevel: 'taluk',
        addressLines: [
          'The Inspector of Police,',
          '{policeStation},',
          '{taluk}, {district} District, Tamil Nadu.',
        ],
        throughChannel: null,
        needsSubDistrict: true,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'Jurisdictional Tamil Nadu Police Station',
        onlinePortal: {
          name: 'Tamil Nadu Police Citizen Portal (CCTNS)',
          url: 'https://eservices.tnpolice.gov.in/',
        },
        onlineNote:
          'Submit at your local Police Station for a Community Service Register (CSR) receipt, or file online on eservices.tnpolice.gov.in.',
        reason:
          'Local police complaints in Tamil Nadu are received and registered (CSR / FIR) by the Inspector of Police / Station House Officer at the jurisdictional police station.',
        source:
          'Tamil Nadu Police Citizen Portal (CCTNS – eservices.tnpolice.gov.in)',
      },
      consumer_complaint: {
        officerDesignation: 'The President, District Consumer Disputes Redressal Commission',
        departmentName:
          'Civil Supplies and Consumer Protection Department, Government of Tamil Nadu',
        officeLevel: 'district',
        addressLines: [
          'The President,',
          'District Consumer Disputes Redressal Commission,',
          '{district} District, Tamil Nadu.',
        ],
        throughChannel: null,
        needsSubDistrict: false,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'District Consumer Disputes Redressal Commission',
        onlinePortal: {
          name: 'e-Daakhil Consumer Portal',
          url: 'https://edaakhil.nic.in/',
        },
        onlineNote:
          'Consumer complaints in Tamil Nadu can be filed online via e-Daakhil (edaakhil.nic.in) or reported on National Consumer Helpline (1915).',
        reason:
          'Consumer disputes regarding defective products, overcharging, or service deficiency are heard by the District Consumer Disputes Redressal Commission.',
        source:
          'Consumer Protection Act, 2019 & Tamil Nadu State Consumer Disputes Redressal Commission',
      },
      bank_complaint: {
        officerDesignation: 'The Branch Manager',
        departmentName: 'Concerned Bank Branch (SLBC Tamil Nadu)',
        officeLevel: 'taluk',
        addressLines: [
          'The Branch Manager,',
          '{bankBranch},',
          '{district} District, Tamil Nadu.',
        ],
        throughChannel: null,
        needsSubDistrict: false,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'Your Home Bank Branch (Branch Manager Desk)',
        onlinePortal: {
          name: 'RBI Complaint Management System (CMS)',
          url: 'https://cms.rbi.org.in/',
        },
        onlineNote:
          'Submit at your home bank branch first and keep a dated acknowledgement; escalate on RBI CMS (cms.rbi.org.in) after 30 days.',
        reason:
          'Account, KYC, and failed transaction issues are resolved first by the Branch Manager before escalation to the RBI Integrated Ombudsman.',
        source:
          'Reserve Bank of India Integrated Ombudsman Scheme (RB-IOS) & SLBC Tamil Nadu',
      },
      scholarship_appeal: {
        officerDesignation:
          'The District Backward Classes / Adi Dravidar Welfare Officer',
        departmentName:
          'Backward Classes, Most Backward Classes & Adi Dravidar Welfare Department, Government of Tamil Nadu',
        officeLevel: 'district',
        addressLines: [
          'The District Backward Classes / Adi Dravidar Welfare Officer,',
          'District Collectorate Complex,',
          '{district} District, Tamil Nadu.',
        ],
        throughChannel: 'The Head of Institution / Principal',
        needsSubDistrict: false,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'District Backward Classes / Adi Dravidar Welfare Office (Collectorate)',
        onlinePortal: {
          name: 'Tamil Nadu State Scholarship Portal (SSP)',
          url: 'https://ssp.tn.gov.in/',
        },
        onlineNote:
          'Track state scholarship status via UMIS / SSP Tamil Nadu (ssp.tn.gov.in) and forward appeals through your school or college Principal.',
        reason:
          'In Tamil Nadu, state student scholarships are verified by the institution head and disbursed by the District BC/MBC or Adi Dravidar & Tribal Welfare Officer.',
        source:
          'Directorate of Backward Classes Welfare & Adi Dravidar Welfare, Govt. of Tamil Nadu (ssp.tn.gov.in)',
      },
      health_service_complaint: {
        officerDesignation: 'The Deputy Director of Health Services (DDHS)',
        departmentName:
          'Department of Health and Family Welfare, Government of Tamil Nadu',
        officeLevel: 'district',
        addressLines: [
          'The Deputy Director of Health Services (DDHS),',
          'District Health Office,',
          '{district} District, Tamil Nadu.',
        ],
        throughChannel: null,
        needsSubDistrict: false,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'Office of the Deputy Director of Health Services (DDHS) / Govt. Hospital',
        onlinePortal: {
          name: 'Mudhalvarin Mugavari / CMCHIS (104)',
          url: 'https://cmhelpline.tnega.org/',
        },
        onlineNote:
          'Government hospital, PHC, and CMCHIS insurance complaints in Tamil Nadu can also be reported on 104 / 1100 or cmhelpline.tnega.org.',
        reason:
          'In Tamil Nadu, Primary Health Centres and district public health services are supervised by the Deputy Director of Health Services (DDHS) (and Joint Director of Health Services for district hospitals).',
        source:
          'Directorate of Public Health & Preventive Medicine, Dept. of Health and Family Welfare, Govt. of Tamil Nadu',
      },
      other_application: {
        officerDesignation: 'The Tahsildar',
        departmentName:
          'Revenue and Disaster Management Department (TN e-Sevai), Government of Tamil Nadu',
        officeLevel: 'taluk',
        addressLines: [
          'The Tahsildar,',
          'Taluk Office, {taluk},',
          '{district} District, Tamil Nadu.',
        ],
        throughChannel: 'The Village Administrative Officer (VAO)',
        needsSubDistrict: true,
        subDistrictTerm: 'Taluk',
        typicalPlace: 'Taluk Office / Nearest TN e-Sevai Centre',
        onlinePortal: {
          name: 'TN e-Sevai Portal',
          url: 'https://www.tnesevai.tn.gov.in/',
        },
        onlineNote:
          'Community, income, nativity, and legal heir certificates in Tamil Nadu are processed through TN e-Sevai (tnesevai.tn.gov.in) after VAO / RI verification.',
        reason:
          'In Tamil Nadu, revenue certificates and general taluk citizen petitions are issued by the jurisdictional Tahsildar after VAO enquiry.',
        source:
          'Tamil Nadu e-Governance Agency (TNeGA) & Revenue Administration, Govt. of Tamil Nadu',
      },
    },
  },

  BR: {
    stateCode: 'BR',
    stateName: 'Bihar',
    defaultSubDistrictTerm: 'Block',
    matchPattern:
      /\b(?:bihar|patna|gaya|bhagalpur|muzaffarpur|purnia|purnea|darbhanga|araria|arwal|aurangabad\s+bihar|banka|begusarai|bhojpur|arrah|buxar|east\s+champaran|motihari|west\s+champaran|bettiah|gopalganj|jamui|jehanabad|kaimur|bhabua|katihar|khagaria|kishanganj|lakhisarai|madhepura|madhubani|munger|nalanda|biharsharif|nawada|rohtas|sasaram|saharsa|samastipur|saran|chapra|chhapra|sheikhpura|sheohar|sitamarhi|siwan|supaul|vaishali|hajipur|thawe)\b|बिहार|पटना|गोपालगंज|मुजफ्फरपुर|दरभंगा|गया|भागलपुर|सिवान|सारण|छपरा|थावे/i,
    entries: {
      pension_complaint: {
        officerDesignation: 'The Assistant Director, District Social Security Cell',
        departmentName:
          'Social Welfare Department (Directorate of Social Security – e-Labharthi), Government of Bihar',
        officeLevel: 'block',
        addressLines: [
          'The Assistant Director, District Social Security Cell,',
          'District Collectorate,',
          '{district} District, Bihar.',
        ],
        throughChannel: 'The Block Development Officer (BDO), {block} Block',
        needsSubDistrict: true,
        subDistrictTerm: 'Block',
        typicalPlace:
          'Block Office (RTPS / Social Security Counter) & District Social Security Cell (Collectorate)',
        onlinePortal: {
          name: 'e-Labharthi Bihar Portal',
          url: 'https://elabharthi.bih.nic.in/',
        },
        onlineNote:
          'Check Jeevan Pramaan / payment status on e-Labharthi (elabharthi.bih.nic.in) or file a statutory grievance on Bihar Lok Shikayat (lokshikayat.bihar.gov.in).',
        reason:
          'In Bihar, Social Security Pensions (Mukhyamantri Vriddhjan, Laxmibai, IGNOAPS) are verified at the Block Office by the BDO and released via e-Labharthi by the Assistant Director, District Social Security Cell.',
        source:
          'Social Welfare Department (Directorate of Social Security / e-Labharthi), Govt. of Bihar',
      },
      rti_application: {
        officerDesignation: 'The Public Information Officer (PIO)',
        departmentName: '{rtiDepartment}, Government of Bihar',
        officeLevel: 'district',
        addressLines: [
          'The Public Information Officer (PIO),',
          '{rtiDepartment},',
          '{district} District, Bihar.',
        ],
        throughChannel: null,
        needsSubDistrict: false,
        subDistrictTerm: 'Block',
        typicalPlace: 'PIO Desk at the concerned Bihar State Department / Block / District Office',
        onlinePortal: {
          name: 'Bihar Jaankari RTI Portal',
          url: 'https://jaankari.bihar.gov.in/',
        },
        onlineNote:
          'Bihar state RTI applications can be submitted directly to the department PIO with ₹10 fee, or via the Jaankari call centre / portal (jaankari.bihar.gov.in).',
        reason:
          'Under Section 6(1) of the RTI Act, 2005 and Bihar RTI Rules, RTI applications are addressed to the Public Information Officer (PIO) of the concerned department.',
        source:
          'Bihar Right to Information Rules, 2005 & Bihar Information Commission',
      },
      ration_card_request: {
        officerDesignation: 'The Sub-Divisional Officer (SDO)',
        departmentName:
          'Food and Consumer Protection Department (EPDS), Government of Bihar',
        officeLevel: 'block',
        addressLines: [
          'The Sub-Divisional Officer (SDO),',
          'Sub-Divisional Office (Food & Supply), {block},',
          '{district} District, Bihar.',
        ],
        throughChannel:
          'The Block Supply Officer (BSO) / Marketing Officer, {block} Block',
        needsSubDistrict: true,
        subDistrictTerm: 'Block',
        typicalPlace: 'Block Supply Office (RTPS Counter) / Sub-Divisional Office (SDO)',
        onlinePortal: {
          name: 'EPDS Bihar (RCMS)',
          url: 'https://epds.bihar.gov.in/',
        },
        onlineNote:
          'Ration card applications and member edits in Bihar can also be filed online on EPDS / RCMS (epds.bihar.gov.in) via the nearest RTPS or CSC centre.',
        reason:
          'Under the Bihar Targeted PDS (Control) Order, 2016, the Sub-Divisional Officer (SDO) is the competent authority for ration cards after verification by the Block Supply Officer (BSO).',
        source:
          'Food and Consumer Protection Department, Govt. of Bihar (Bihar Targeted PDS Control Order, 2016 & epds.bihar.gov.in)',
      },
      land_record_correction: {
        officerDesignation: 'The Circle Officer (Anchal Adhikari)',
        departmentName:
          'Revenue and Land Reforms Department (Bihar Bhumi), Government of Bihar',
        officeLevel: 'block',
        addressLines: [
          'The Circle Officer (Anchal Adhikari),',
          'Anchal Office, {block},',
          '{district} District, Bihar.',
        ],
        throughChannel: 'The Revenue Karamchari / Circle Inspector, {block} Anchal',
        needsSubDistrict: true,
        subDistrictTerm: 'Block',
        typicalPlace: 'Anchal Office (Circle Officer / Parimarjan Counter)',
        onlinePortal: {
          name: 'Bihar Bhumi (Parimarjan / Mutation)',
          url: 'https://biharbhumi.bihar.gov.in/',
        },
        onlineNote:
          'Jamabandi corrections (Parimarjan Plus) and Dakhil-Kharij applications in Bihar can also be filed online on Bihar Bhumi (biharbhumi.bihar.gov.in).',
        reason:
          'In Bihar, land mutation (Dakhil-Kharij) and Jamabandi record corrections are handled at the Anchal (Block) level by the Circle Officer (Anchal Adhikari) based on the Revenue Karamchari report.',
        source:
          'Revenue and Land Reforms Department, Govt. of Bihar (Bihar Land Mutation Act, 2011 & biharbhumi.bihar.gov.in)',
      },
      wage_complaint: {
        officerDesignation: 'The Programme Officer (MGNREGA)',
        departmentName:
          'Rural Development Department (RDD), Government of Bihar',
        officeLevel: 'block',
        addressLines: [
          'The Programme Officer (MGNREGA),',
          'Block Office, {block},',
          '{district} District, Bihar.',
        ],
        throughChannel: 'The Panchayat Rozgar Sevak (PRS), Gram Panchayat',
        needsSubDistrict: true,
        subDistrictTerm: 'Block',
        typicalPlace: 'MGNREGA Office at the Block Headquarters',
        onlinePortal: {
          name: 'Bihar Lok Shikayat Nivaran Portal',
          url: 'https://lokshikayat.bihar.gov.in/',
        },
        onlineNote:
          'Submit to the Block MGNREGA Programme Officer, or file a time-bound complaint on Bihar Lok Shikayat Nivaran (lokshikayat.bihar.gov.in).',
        reason:
          'In Bihar, each Block has a dedicated MGNREGA Programme Officer under the Rural Development Department to resolve job card and delayed wage complaints.',
        source:
          'Rural Development Department, Govt. of Bihar (MGNREGA Block Programme Officer structure)',
      },
      public_grievance: {
        officerDesignation:
          'The District Public Grievance Redressal Officer (DPGRO)',
        departmentName:
          'Bihar Right to Public Grievance Redressal (Lok Shikayat Nivaran), Government of Bihar',
        officeLevel: 'district',
        addressLines: [
          'The District Public Grievance Redressal Officer (DPGRO),',
          'District Collectorate,',
          '{district} District, Bihar.',
        ],
        throughChannel: null,
        needsSubDistrict: false,
        subDistrictTerm: 'Block',
        typicalPlace: 'Public Grievance Redressal Counter (Collectorate / Sub-Division)',
        onlinePortal: {
          name: 'Bihar Lok Shikayat Nivaran Portal',
          url: 'https://lokshikayat.bihar.gov.in/',
        },
        onlineNote:
          'Under Bihar’s Right to Public Grievance Redressal Act, you can also file online at lokshikayat.bihar.gov.in for a legally mandated hearing within 60 days.',
        reason:
          'In Bihar, citizens have a statutory right to time-bound hearing of civic and scheme complaints before the District/Sub-Divisional Public Grievance Redressal Officer (DPGRO/SDPGRO).',
        source:
          'Bihar Right to Public Grievance Redressal Act, 2015 (lokshikayat.bihar.gov.in)',
      },
      police_complaint: {
        officerDesignation: 'The Station House Officer (Thana Adhyaksha)',
        departmentName: 'Bihar Police',
        officeLevel: 'block',
        addressLines: [
          'The Station House Officer (Thana Adhyaksha),',
          '{policeStation},',
          '{block}, {district} District, Bihar.',
        ],
        throughChannel: null,
        needsSubDistrict: true,
        subDistrictTerm: 'Block',
        typicalPlace: 'Jurisdictional Local Police Station (Thana)',
        onlinePortal: {
          name: 'Bihar Police Citizen Portal',
          url: 'https://police.bihar.gov.in/',
        },
        onlineNote:
          'Submit in person at your local Thana and ask for a stamped receiving copy; citizen services are listed at police.bihar.gov.in.',
        reason:
          'Local complaints in Bihar are first submitted to the Station House Officer (Thana Adhyaksha) of the jurisdictional police station.',
        source: 'Bihar Police Manual & jurisdictional Thana norms (police.bihar.gov.in)',
      },
      consumer_complaint: {
        officerDesignation: 'The President, District Consumer Disputes Redressal Commission',
        departmentName:
          'Food and Consumer Protection Department, Government of Bihar',
        officeLevel: 'district',
        addressLines: [
          'The President,',
          'District Consumer Disputes Redressal Commission,',
          '{district} District, Bihar.',
        ],
        throughChannel: null,
        needsSubDistrict: false,
        subDistrictTerm: 'Block',
        typicalPlace: 'District Consumer Disputes Redressal Commission',
        onlinePortal: {
          name: 'e-Daakhil Consumer Portal',
          url: 'https://edaakhil.nic.in/',
        },
        onlineNote:
          'File consumer complaints online via e-Daakhil (edaakhil.nic.in) or call National Consumer Helpline 1915.',
        reason:
          'Consumer complaints for defective products, overcharging, or denied refunds are decided by the District Consumer Disputes Redressal Commission.',
        source:
          'Consumer Protection Act, 2019 & Bihar State Consumer Disputes Redressal Commission',
      },
      bank_complaint: {
        officerDesignation: 'The Branch Manager',
        departmentName: 'Concerned Bank Branch (SLBC Bihar)',
        officeLevel: 'block',
        addressLines: [
          'The Branch Manager,',
          '{bankBranch},',
          '{district} District, Bihar.',
        ],
        throughChannel: null,
        needsSubDistrict: false,
        subDistrictTerm: 'Block',
        typicalPlace: 'Your Home Bank Branch (Branch Manager Desk)',
        onlinePortal: {
          name: 'RBI Complaint Management System (CMS)',
          url: 'https://cms.rbi.org.in/',
        },
        onlineNote:
          'Submit at your home bank branch first and keep a dated receipt. Escalate to RBI CMS (cms.rbi.org.in) if unresolved after 30 days.',
        reason:
          'Bank account, KYC, and failed transaction complaints must first be raised with the Branch Manager before approaching the RBI Integrated Ombudsman.',
        source:
          'Reserve Bank of India Integrated Ombudsman Scheme (RB-IOS) & SLBC Bihar',
      },
      scholarship_appeal: {
        officerDesignation: 'The District Welfare Officer / District Programme Officer (Education)',
        departmentName:
          'Education Department & SC-ST / BC-EBC Welfare Department (PMS Bihar), Government of Bihar',
        officeLevel: 'district',
        addressLines: [
          'The District Welfare Officer,',
          'District Collectorate,',
          '{district} District, Bihar.',
        ],
        throughChannel: 'The Block Welfare Officer, {block} Block',
        needsSubDistrict: true,
        subDistrictTerm: 'Block',
        typicalPlace: 'District Welfare Office / District Education Office (Collectorate)',
        onlinePortal: {
          name: 'Bihar Post Matric Scholarship (PMS)',
          url: 'https://pmsonline.bih.nic.in/',
        },
        onlineNote:
          'Check verification and payment status on Bihar PMS (pmsonline.bih.nic.in) or Medhasoft and route physical appeals through the Block Welfare Officer.',
        reason:
          'In Bihar, state student scholarships (PMS / Medhasoft) are verified at the block/institution level and cleared by the District Welfare Officer / DPO (Education).',
        source:
          'Education Department & SC/ST/BC-EBC Welfare Dept., Govt. of Bihar (pmsonline.bih.nic.in)',
      },
      health_service_complaint: {
        officerDesignation: 'The Civil Surgeon-cum-Chief Medical Officer',
        departmentName:
          'Health Department (State Health Society), Government of Bihar',
        officeLevel: 'district',
        addressLines: [
          'The Civil Surgeon-cum-Chief Medical Officer,',
          'Civil Surgeon Office / Sadar Hospital,',
          '{district} District, Bihar.',
        ],
        throughChannel:
          'The Medical Officer In-Charge (MOIC), Primary Health Centre, {block}',
        needsSubDistrict: true,
        subDistrictTerm: 'Block',
        typicalPlace: 'Civil Surgeon Office at the District Sadar Hospital',
        onlinePortal: {
          name: 'Bihar Lok Shikayat Nivaran Portal',
          url: 'https://lokshikayat.bihar.gov.in/',
        },
        onlineNote:
          'Government hospital and PHC complaints in Bihar can also be lodged on Bihar Lok Shikayat Nivaran (lokshikayat.bihar.gov.in) or Health Helpline 104.',
        reason:
          'In Bihar, the district head of government health services is designated Civil Surgeon-cum-Chief Medical Officer, supervising Sadar Hospitals and Block PHCs.',
        source:
          'Health Department & State Health Society, Govt. of Bihar (Civil Surgeon administrative norms)',
      },
      other_application: {
        officerDesignation: 'The Circle Officer / Block Development Officer (RTPS Counter)',
        departmentName:
          'General Administration Department (RTPS Bihar), Government of Bihar',
        officeLevel: 'block',
        addressLines: [
          'The Circle Officer / Block Development Officer,',
          'Block Office (RTPS Counter), {block},',
          '{district} District, Bihar.',
        ],
        throughChannel: null,
        needsSubDistrict: true,
        subDistrictTerm: 'Block',
        typicalPlace: 'RTPS Counter at the Block / Anchal Office',
        onlinePortal: {
          name: 'RTPS Bihar (ServicePlus)',
          url: 'https://serviceonline.bihar.gov.in/',
        },
        onlineNote:
          'Caste, income, residence, and other statutory certificates in Bihar are issued through RTPS Bihar (serviceonline.bihar.gov.in) or the Block RTPS counter.',
        reason:
          'Under the Bihar Right to Public Services (RTPS) Act, 2011, citizen certificates and general block-level petitions are received at the Block/Anchal RTPS counter.',
        source:
          'Bihar Right to Public Services (RTPS) Act, 2011 (serviceonline.bihar.gov.in)',
      },
    },
  },

  UP: {
    stateCode: 'UP',
    stateName: 'Uttar Pradesh',
    defaultSubDistrictTerm: 'Tehsil',
    matchPattern:
      /\b(?:uttar\s*pradesh|lucknow|kanpur|varanasi|banaras|prayagraj|allahabad|agra|meerut|ghaziabad|noida|gautam\s+buddha\s+nagar|gorakhpur|bareilly|aligarh|moradabad|saharanpur|jhansi|mathura|ayodhya|faizabad|firozabad|muzaffarnagar|shahjahanpur|rampur|mau|azamgarh|jaunpur|ballia|ghazipur|deoria|basti|gonda|bahraich|sitapur|hardoi|unnao|rae\s*bareli|amethi|sultanpur|pratapgarh|fatehpur|banda|chitrakoot|mirzapur|sonbhadra|bhadohi|chandauli|etawah|mainpuri|farrukhabad|kannauj|budaun|pilibhit|lakhimpur\s+kheri|barabanki|bulandshahr|hapur|shamli|baghpat|bijnor|amroha|sambhal|hathras|kasganj|etah|maharajganj|kushinagar|siddharthnagar|sant\s+kabir\s+nagar|shravasti|balrampur|ambedkar\s+nagar|kaushambi|hamirpur|mahoba|lalitpur|jalaun|auraiya)\b|उत्तर\s*प्रदेश|लखनऊ|कानपुर|वाराणसी|प्रयागराज|इलाहाबाद|आगरा|मेरठ|गोरखपुर|बरेली|अयोध्या|नोएडा|गाज़ियाबाद|गाजियाबाद/i,
    entries: {
      pension_complaint: {
        officerDesignation:
          'The District Social Welfare Officer (Zila Samaj Kalyan Adhikari)',
        departmentName:
          'Social Welfare Department (Samaj Kalyan Vibhag), Government of Uttar Pradesh',
        officeLevel: 'district',
        addressLines: [
          'The District Social Welfare Officer (Zila Samaj Kalyan Adhikari),',
          'Vikas Bhawan,',
          '{district} District, Uttar Pradesh.',
        ],
        throughChannel: 'The Block Development Officer (BDO), {block} Block',
        needsSubDistrict: true,
        subDistrictTerm: 'Block',
        typicalPlace:
          'Samaj Kalyan Office at Vikas Bhawan (District) / Block Development Office',
        onlinePortal: {
          name: 'Integrated Social Pension Portal UP (SSPY-UP)',
          url: 'https://sspy-up.gov.in/',
        },
        onlineNote:
          'Old-Age, Widow, and Divyangjan pension status in UP can be checked on sspy-up.gov.in, or escalated online via Jansunwai IGRS (jansunwai.up.nic.in).',
        reason:
          'In Uttar Pradesh, social security pensions are verified at the block/SDM level and sanctioned/released by the District Social Welfare Officer (Zila Samaj Kalyan Adhikari) at Vikas Bhawan.',
        source:
          'Directorate of Social Welfare (Samaj Kalyan Vibhag), Govt. of Uttar Pradesh (sspy-up.gov.in)',
      },
      rti_application: {
        officerDesignation:
          'The Public Information Officer (Jan Soochna Adhikari)',
        departmentName: '{rtiDepartment}, Government of Uttar Pradesh',
        officeLevel: 'district',
        addressLines: [
          'The Public Information Officer (Jan Soochna Adhikari),',
          '{rtiDepartment},',
          '{district} District, Uttar Pradesh.',
        ],
        throughChannel: null,
        needsSubDistrict: false,
        subDistrictTerm: 'Tehsil',
        typicalPlace: 'Jan Soochna Adhikari (PIO) Desk at the concerned UP Department office',
        onlinePortal: {
          name: 'UP RTI Online Portal',
          url: 'https://rtionline.up.gov.in/',
        },
        onlineNote:
          'Uttar Pradesh State RTI requests can be filed online at rtionline.up.gov.in or sent directly to the Jan Soochna Adhikari with ₹10 fee.',
        reason:
          'Under Section 6(1) of the RTI Act, 2005 and UP RTI Rules, 2015, applications are submitted directly to the department Public Information Officer (Jan Soochna Adhikari).',
        source:
          'Uttar Pradesh Right to Information Rules, 2015 & UP Information Commission (rtionline.up.gov.in)',
      },
      ration_card_request: {
        officerDesignation: 'The Sub-Divisional Magistrate / Supply Inspector (Poorti Nirikshak)',
        departmentName:
          'Food and Civil Supplies Department (Khadya Evam Rasad Vibhag), Government of Uttar Pradesh',
        officeLevel: 'taluk',
        addressLines: [
          'The Sub-Divisional Magistrate (Food & Supply),',
          'Tehsil Supply Office, {tehsil},',
          '{district} District, Uttar Pradesh.',
        ],
        throughChannel: 'The Supply Inspector (Poorti Nirikshak), {tehsil} Tehsil',
        needsSubDistrict: true,
        subDistrictTerm: 'Tehsil',
        typicalPlace: 'Supply Inspector Office at the Tehsil / District Supply Office (DSO)',
        onlinePortal: {
          name: 'FCS UP (Food & Civil Supplies Portal)',
          url: 'https://fcs.up.gov.in/',
        },
        onlineNote:
          'Ration card updates and Kotedar complaints in UP can also be submitted via CSC / e-District, FCS UP (fcs.up.gov.in), or Helpline 1967.',
        reason:
          'In Uttar Pradesh, rural and urban ration card unit additions/deletions and Kotedar complaints are verified by the Tehsil Supply Inspector (Poorti Nirikshak) under the SDM / District Supply Officer.',
        source:
          'Department of Food and Civil Supplies (Khadya Evam Rasad Vibhag), Govt. of Uttar Pradesh (fcs.up.gov.in)',
      },
      land_record_correction: {
        officerDesignation: 'The Tehsildar',
        departmentName:
          'Board of Revenue (Rajaswa Parishad – Bhulekh UP), Government of Uttar Pradesh',
        officeLevel: 'taluk',
        addressLines: [
          'The Tehsildar,',
          'Tehsil Office, {tehsil},',
          '{district} District, Uttar Pradesh.',
        ],
        throughChannel: 'The Revenue Lekhpal / Revenue Inspector (Kanoongo)',
        needsSubDistrict: true,
        subDistrictTerm: 'Tehsil',
        typicalPlace: 'Tehsil Office (Revenue Court / Sampoorna Samadhan Diwas)',
        onlinePortal: {
          name: 'UP Bhulekh Portal',
          url: 'https://upbhulekh.gov.in/',
        },
        onlineNote:
          'Khatauni / Khasra records can be verified on UP Bhulekh (upbhulekh.gov.in) and land mutation/correction applications submitted at the Tehsil office.',
        reason:
          'Under the UP Revenue Code, 2006, Khatauni corrections and mutation (Dakhil-Kharij) are decided by the Tehsildar after Lekhpal and Revenue Inspector (Kanoongo) verification.',
        source:
          'Board of Revenue (UP Revenue Code, 2006 & Bhulekh UP), Govt. of Uttar Pradesh (upbhulekh.gov.in)',
      },
      wage_complaint: {
        officerDesignation: 'The Block Development Officer (Khand Vikas Adhikari)',
        departmentName:
          'Rural Development Department (Gramya Vikas Vibhag), Government of Uttar Pradesh',
        officeLevel: 'block',
        addressLines: [
          'The Block Development Officer (Khand Vikas Adhikari),',
          'Block Development Office, {block},',
          '{district} District, Uttar Pradesh.',
        ],
        throughChannel: 'The Gram Rojgar Sevak / Gram Panchayat Adhikari',
        needsSubDistrict: true,
        subDistrictTerm: 'Block',
        typicalPlace: 'Block Development Office (Khand Vikas Karyalaya)',
        onlinePortal: {
          name: 'Jansunwai – Samadhan (IGRS UP)',
          url: 'https://jansunwai.up.nic.in/',
        },
        onlineNote:
          'Submit to the Khand Vikas Adhikari (BDO) or register an online MGNREGA wage complaint on Jansunwai IGRS (jansunwai.up.nic.in) / CM Helpline 1076.',
        reason:
          'In Uttar Pradesh, the Block Development Officer (Khand Vikas Adhikari) acts as the MGNREGA Programme Officer responsible for muster rolls and pending rural wages.',
        source:
          'Department of Rural Development (Gramya Vikas Vibhag), Govt. of Uttar Pradesh',
      },
      public_grievance: {
        officerDesignation: 'The District Magistrate (Zila Adhikari)',
        departmentName:
          'District Collectorate (Jansunwai – IGRS), Government of Uttar Pradesh',
        officeLevel: 'district',
        addressLines: [
          'The District Magistrate (Zila Adhikari),',
          'Collectorate Office,',
          '{district} District, Uttar Pradesh.',
        ],
        throughChannel: null,
        needsSubDistrict: false,
        subDistrictTerm: 'Tehsil',
        typicalPlace: 'District Collectorate (DM Office / Jansunwai Counter)',
        onlinePortal: {
          name: 'Jansunwai – Samadhan (IGRS UP)',
          url: 'https://jansunwai.up.nic.in/',
        },
        onlineNote:
          'General civic grievances in UP can also be lodged online anytime on Jansunwai IGRS (jansunwai.up.nic.in) or by calling CM Helpline 1076.',
        reason:
          'In Uttar Pradesh, cross-departmental civic grievances are received by the District Magistrate (Zila Adhikari) at the Collectorate and tracked under Jansunwai IGRS.',
        source:
          'Integrated Grievance Redressal System (Jansunwai – IGRS), Govt. of Uttar Pradesh (jansunwai.up.nic.in)',
      },
      police_complaint: {
        officerDesignation: 'The Station House Officer (Thana Prabhari)',
        departmentName: 'Uttar Pradesh Police',
        officeLevel: 'taluk',
        addressLines: [
          'The Station House Officer (Thana Prabhari),',
          '{policeStation},',
          '{tehsil}, {district} District, Uttar Pradesh.',
        ],
        throughChannel: null,
        needsSubDistrict: true,
        subDistrictTerm: 'Tehsil',
        typicalPlace: 'Jurisdictional Local Police Station (Thana)',
        onlinePortal: {
          name: 'UP Police Citizen Portal (UPCOP)',
          url: 'https://uppolice.gov.in/',
        },
        onlineNote:
          'Submit in person at your local Thana (take a stamped receipt) or use UPCOP online services at uppolice.gov.in.',
        reason:
          'Local police complaints in Uttar Pradesh are lodged first with the Station House Officer (Thana Prabhari) of the jurisdictional police station.',
        source:
          'Uttar Pradesh Police Citizen Services (UPCOP) & jurisdictional Thana norms (uppolice.gov.in)',
      },
      consumer_complaint: {
        officerDesignation: 'The President, District Consumer Disputes Redressal Commission',
        departmentName:
          'Department of Food, Civil Supplies & Consumer Protection, Government of Uttar Pradesh',
        officeLevel: 'district',
        addressLines: [
          'The President,',
          'District Consumer Disputes Redressal Commission,',
          '{district} District, Uttar Pradesh.',
        ],
        throughChannel: null,
        needsSubDistrict: false,
        subDistrictTerm: 'Tehsil',
        typicalPlace: 'District Consumer Disputes Redressal Commission',
        onlinePortal: {
          name: 'e-Daakhil Consumer Portal',
          url: 'https://edaakhil.nic.in/',
        },
        onlineNote:
          'File consumer complaints online via e-Daakhil (edaakhil.nic.in) or call National Consumer Helpline 1915.',
        reason:
          'Consumer complaints regarding defective products, overcharging, or denied refunds are decided by the District Consumer Disputes Redressal Commission.',
        source:
          'Consumer Protection Act, 2019 & UP State Consumer Disputes Redressal Commission',
      },
      bank_complaint: {
        officerDesignation: 'The Branch Manager',
        departmentName: 'Concerned Bank Branch (SLBC Uttar Pradesh)',
        officeLevel: 'taluk',
        addressLines: [
          'The Branch Manager,',
          '{bankBranch},',
          '{district} District, Uttar Pradesh.',
        ],
        throughChannel: null,
        needsSubDistrict: false,
        subDistrictTerm: 'Tehsil',
        typicalPlace: 'Your Home Bank Branch (Branch Manager Desk)',
        onlinePortal: {
          name: 'RBI Complaint Management System (CMS)',
          url: 'https://cms.rbi.org.in/',
        },
        onlineNote:
          'Submit first at your home bank branch and take a dated receipt. If unresolved after 30 days, file on RBI CMS (cms.rbi.org.in).',
        reason:
          'Banking disputes must first be raised in writing with the Branch Manager before escalation to the RBI Integrated Ombudsman.',
        source:
          'Reserve Bank of India Integrated Ombudsman Scheme (RB-IOS) & SLBC Uttar Pradesh',
      },
      scholarship_appeal: {
        officerDesignation:
          'The District Social Welfare Officer / District Backward Classes Welfare Officer',
        departmentName:
          'Social Welfare & Backward Classes Welfare Department (UP Scholarship), Government of Uttar Pradesh',
        officeLevel: 'district',
        addressLines: [
          'The District Social Welfare Officer,',
          'Vikas Bhawan,',
          '{district} District, Uttar Pradesh.',
        ],
        throughChannel: 'The Principal / Head of Institution',
        needsSubDistrict: false,
        subDistrictTerm: 'Tehsil',
        typicalPlace: 'Samaj Kalyan / Pichhda Varg Kalyan Office at Vikas Bhawan',
        onlinePortal: {
          name: 'UP Scholarship & Fee Reimbursement Portal',
          url: 'https://scholarship.up.gov.in/',
        },
        onlineNote:
          'Track status on scholarship.up.gov.in, or escalate pending UP scholarships via Jansunwai IGRS (jansunwai.up.nic.in).',
        reason:
          'In Uttar Pradesh, student scholarships are forwarded by the Principal and verified/sanctioned by the District Social Welfare / Backward Classes Welfare Officer at Vikas Bhawan.',
        source:
          'Social Welfare & Backward Classes Welfare Departments, Govt. of Uttar Pradesh (scholarship.up.gov.in)',
      },
      health_service_complaint: {
        officerDesignation: 'The Chief Medical Officer (CMO)',
        departmentName:
          'Department of Medical Health and Family Welfare, Government of Uttar Pradesh',
        officeLevel: 'district',
        addressLines: [
          'The Chief Medical Officer (CMO),',
          'Office of the Chief Medical Officer,',
          '{district} District, Uttar Pradesh.',
        ],
        throughChannel:
          'The Superintendent, Community Health Centre (CHC), {block}',
        needsSubDistrict: true,
        subDistrictTerm: 'Block',
        typicalPlace: 'Office of the Chief Medical Officer (CMO) / District Hospital',
        onlinePortal: {
          name: 'Jansunwai – Samadhan (IGRS UP)',
          url: 'https://jansunwai.up.nic.in/',
        },
        onlineNote:
          'Government hospital, CHC/PHC, and Ayushman Bharat complaints in UP can also be lodged on Jansunwai IGRS (jansunwai.up.nic.in) or Helpline 1076.',
        reason:
          'In Uttar Pradesh, district government hospitals, CHCs, and PHCs are administered by the Chief Medical Officer (CMO).',
        source:
          'Directorate General of Medical and Health Services, Govt. of Uttar Pradesh',
      },
      other_application: {
        officerDesignation: 'The Sub-Divisional Magistrate (Up-Ziladhikari / SDM)',
        departmentName:
          'Revenue Administration (e-District UP), Government of Uttar Pradesh',
        officeLevel: 'taluk',
        addressLines: [
          'The Sub-Divisional Magistrate (SDM),',
          'Tehsil Office, {tehsil},',
          '{district} District, Uttar Pradesh.',
        ],
        throughChannel: 'The Tehsildar, {tehsil} Tehsil',
        needsSubDistrict: true,
        subDistrictTerm: 'Tehsil',
        typicalPlace: 'Tehsil Office (SDM / e-District Jan Seva Kendra)',
        onlinePortal: {
          name: 'e-District Uttar Pradesh',
          url: 'https://edistrict.up.gov.in/',
        },
        onlineNote:
          'Income, caste, domicile, and citizen applications in UP can also be filed via e-District UP (edistrict.up.gov.in) or nearest Jan Seva Kendra (CSC).',
        reason:
          'In Uttar Pradesh, general citizen petitions and statutory certificates are processed at the Tehsil by the Sub-Divisional Magistrate (SDM) / Tehsildar through e-District.',
        source:
          'Department of IT & Electronics / Revenue Administration (e-District UP), Govt. of Uttar Pradesh',
      },
    },
  },
};

export const SUB_DISTRICT_LABEL_PATTERN =
  /^(taluk|taluka|block|tehsil|mandal|anchal|sub-?division|ब्लॉक|तहसील|तालुका|प्रखंड|अंचल|வட்டம்|தாலுகா|ஒன்றியம்|మండలం|ತಾಲೂಕು|താലൂക്ക്|તાલુકો|ਤਹਿਸੀਲ|ବ୍ଲକ|ব্লক|تحصیل)/i;

const SUB_DISTRICT_REQUIRED_FIELD_BY_TERM: Record<SubDistrictTerm, RequiredFieldSpec> = {
  Taluk: {
    key: 'sub_district',
    label: 'Taluk',
    labelPattern: SUB_DISTRICT_LABEL_PATTERN,
    questions: {
      hi: 'आपका इलाका किस तालुका या ब्लॉक में आता है?',
      en: 'Which taluk does your area come under?',
      ta: 'உங்கள் ஊர் எந்த வட்டம் (தாலுகா) உட்பட்டது?',
      bn: 'আপনার এলাকা কোন তালুক বা ব্লকের অধীনে পড়ে?',
      te: 'మీ ప్రాంతం ఏ తాలూకా లేదా మండలం కిందకు వస్తుంది?',
      mr: 'तुमचा भाग कोणत्या तालुक्यात येतो?',
      kn: 'ನಿಮ್ಮ ಊರು ಯಾವ ತಾಲೂಕಿಗೆ ಸೇರುತ್ತದೆ?',
      ml: 'നിങ്ങളുടെ പ്രദേശം ഏത് താലൂക്കിലാണ് വരുന്നത്?',
      gu: 'તમારો વિસ્તાર કયા તાલુકામાં આવે છે?',
      pa: 'ਤੁਹਾਡਾ ਇਲਾਕਾ ਕਿਸ ਤਾਲੁਕੇ ਜਾਂ ਤਹਿਸੀਲ ਵਿੱਚ ਆਉਂਦਾ ਹੈ?',
      or: 'ଆପଣଙ୍କ ଅଞ୍ଚଳ କେଉଁ ତାଲୁକା ବା ବ୍ଲକ ଅଧୀନରେ ଆସେ?',
      as: 'আপোনাৰ অঞ্চলটো কোনটো তালুক বা ব্লকৰ অধীনত পৰে?',
      ur: 'آپ کا علاقہ کس تعلقہ یا بلاک میں آتا ہے؟',
    },
  },
  Block: {
    key: 'sub_district',
    label: 'Block',
    labelPattern: SUB_DISTRICT_LABEL_PATTERN,
    questions: {
      hi: 'आपका गाँव या इलाका किस ब्लॉक (प्रखंड) में आता है?',
      en: 'Which block does your village or area come under?',
      ta: 'உங்கள் ஊர் எந்த ஊராட்சி ஒன்றியம் (பிளாக்) உட்பட்டது?',
      bn: 'আপনার গ্রাম বা এলাকা কোন ব্লকের অধীনে পড়ে?',
      te: 'మీ గ్రామం లేదా ప్రాంతం ఏ బ్లాక్ / మండలం కిందకు వస్తుంది?',
      mr: 'तुमचे गाव कोणत्या ब्लॉक किंवा तालुक्यात येते?',
      kn: 'ನಿಮ್ಮ ಗ್ರಾಮ ಯಾವ ಬ್ಲಾಕ್ ಅಥವಾ ತಾಲೂಕಿಗೆ ಸೇರುತ್ತದೆ?',
      ml: 'നിങ്ങളുടെ ഗ്രാമം ഏത് ബ്ലോക്കിലാണ് വരുന്നത്?',
      gu: 'તમારું ગામ કયા બ્લોક કે તાલુકામાં આવે છે?',
      pa: 'ਤੁਹਾਡਾ ਪਿੰਡ ਕਿਸ ਬਲਾਕ ਵਿੱਚ ਆਉਂਦਾ ਹੈ?',
      or: 'ଆପଣଙ୍କ ଗାଁ କେଉଁ ବ୍ଲକ ଅଧୀନରେ ଆସେ?',
      as: 'আপোনাৰ গাঁওখন কোনটো ব্লকৰ অধীনত পৰে?',
      ur: 'آپ کا گاؤں یا علاقہ کس بلاک میں آتا ہے؟',
    },
  },
  Tehsil: {
    key: 'sub_district',
    label: 'Tehsil',
    labelPattern: SUB_DISTRICT_LABEL_PATTERN,
    questions: {
      hi: 'आपका गाँव या इलाका किस तहसील में आता है?',
      en: 'Which tehsil does your village or area come under?',
      ta: 'உங்கள் ஊர் எந்த தாலுகா (தெஹ்சில்) உட்பட்டது?',
      bn: 'আপনার এলাকা কোন তহসিল বা ব্লকের অধীনে পড়ে?',
      te: 'మీ ప్రాంతం ఏ తహసీల్ లేదా మండలం కిందకు వస్తుంది?',
      mr: 'तुमचे गाव कोणत्या तहसील किंवा तालुक्यात येते?',
      kn: 'ನಿಮ್ಮ ಊರು ಯಾವ ತಹಸೀಲ್ ಅಥವಾ ತಾಲೂಕಿಗೆ ಸೇರುತ್ತದೆ?',
      ml: 'നിങ്ങളുടെ പ്രദേശം ഏത് താലൂക്കിലാണ് വരുന്നത്?',
      gu: 'તમારો વિસ્તાર કયા તાલુકા કે તહસીલમાં આવે છે?',
      pa: 'ਤੁਹਾਡਾ ਪਿੰਡ ਕਿਸ ਤਹਿਸੀਲ ਵਿੱਚ ਆਉਂਦਾ ਹੈ?',
      or: 'ଆପଣଙ୍କ ଅଞ୍ଚଳ କେଉଁ ତହସିଲ ଅଧୀନରେ ଆସେ?',
      as: 'আপোনাৰ অঞ্চলটো কোনটো তহচিল বা ব্লকৰ অধীনত পৰে?',
      ur: 'آپ کا گاؤں یا علاقہ کس تحصیل میں آتا ہے؟',
    },
  },
};

export function getSubDistrictFieldSpec(term: SubDistrictTerm): RequiredFieldSpec {
  return SUB_DISTRICT_REQUIRED_FIELD_BY_TERM[term] || SUB_DISTRICT_REQUIRED_FIELD_BY_TERM.Block;
}

function isFilledRoutingValue(val: string | undefined): val is string {
  if (!val) return false;
  const trimmed = val.trim();
  return trimmed.length > 0 && !/^\[.*\]$/.test(trimmed);
}

export function extractRoutingLocationParts(fields: CaseField[]): {
  village: string;
  subDistrict: string;
  district: string;
  state: string;
  location: string;
  rtiDepartment: string;
  bankBranch: string;
  hospital: string;
  policeStation: string;
} {
  const findVal = (pattern: RegExp): string => {
    const match = fields.find(
      (f) => pattern.test(f.label.trim()) && isFilledRoutingValue(f.value)
    );
    return match ? match.value.trim() : '';
  };

  const village = findVal(
    /^(village|ward|gram|गाँव|ग्राम|கிராமம்|ஊர்|গ্রাম|గ్రామం|ಗ್ರಾಮ|ഗ്രാമം|ગામ|ਪਿੰਡ|ଗାଁ|গাঁও|گاؤں)/i
  );
  let subDistrict = findVal(SUB_DISTRICT_LABEL_PATTERN);
  const district = findVal(
    /^(district|जिला|ज़िला|जिल्हा|மாவட்டம்|জেলা|జిల్లా|ಜಿಲ್ಲೆ|ജില്ല|જિલ્લો|ਜ਼ਿਲ੍ਹਾ|ଜିଲ୍ଲା|জিলা|ضلع)/i
  );
  const state = findVal(
    /^(state|राज्य|மாநிலம்|রাজ্য|రాష్ట్రం|ರಾಜ್ಯ|സംസ്ഥാനം|રાજ્ય|ਰਾਜ|ରାଜ୍ୟ|ৰাজ্য|ریاست)/i
  );
  const location = findVal(
    /^(location|address|city|town|place|पता|पत्ता|ಸ್ಥಳ|സ്ഥലം|સ્થળ|ਪਤਾ|ଠିକଣା|ঠিকনা|پتہ)/i
  );

  // Also detect embedded taluk/block/tehsil inside a generic Location field (e.g. "Melur taluk, Madurai")
  if (!subDistrict && location) {
    const embedded = location.match(
      /([A-Za-z][A-Za-z\s.-]{1,30}?)\s+(?:taluk|taluka|block|tehsil|mandal|anchal)\b/i
    );
    if (embedded?.[1]) {
      subDistrict = embedded[1].trim();
    }
  }

  // Strip redundant trailing "Taluk" / "Block" / "Tehsil" / "District" for clean template interpolation
  const cleanSubDistrict = subDistrict
    .replace(/\s+(?:taluk|taluka|block|tehsil|mandal|anchal)$/i, '')
    .trim();
  const cleanDistrict = district
    .replace(/\s+(?:district|dist\.?|जिला|ज़िला|மாவட்டம்|ಜಿಲ್ಲೆ)$/i, '')
    .trim();

  const rtiDepartment = findVal(/^(department|office|ministry|विभाग|कार्यालय)/i);
  const bankBranch = findVal(/^(bank|branch|बैंक|शाखा)/i);
  const hospital = findVal(/^(hospital|clinic|phc|chc|health\s*centre|अस्पताल)/i);
  const policeStation = findVal(/^(police\s*station|thana|थाना)/i);

  return {
    village,
    subDistrict: cleanSubDistrict,
    district: cleanDistrict,
    state,
    location,
    rtiDepartment,
    bankBranch,
    hospital,
    policeStation,
  };
}

export function hasSubDistrictValue(fields: CaseField[]): boolean {
  return Boolean(extractRoutingLocationParts(fields).subDistrict);
}

/**
 * Dynamically detects whether the user's location belongs to a state configured
 * in STATE_ROUTING_REGISTRY. Scans State/District/Location fields first, then extraTexts.
 */
export function detectRoutingState(
  fields: CaseField[] = [],
  extraTexts: string[] = []
): StateRoutingConfig | null {
  const configs = Object.values(STATE_ROUTING_REGISTRY);
  const orderedFieldCandidates = [
    ...fields
      .filter((f) => /^(state|राज्य|மாநிலம்|ರಾಜ್ಯ)$/i.test(f.label.trim()))
      .map((f) => f.value),
    ...fields
      .filter((f) =>
        /^(district|taluk|taluka|block|tehsil|location|address|city|town|place|village)/i.test(
          f.label.trim()
        )
      )
      .map((f) => f.value),
    ...extraTexts,
  ].filter((v): v is string => typeof v === 'string' && v.trim().length > 0);

  for (const candidate of orderedFieldCandidates) {
    for (const cfg of configs) {
      if (cfg.matchPattern.test(candidate)) {
        return cfg;
      }
    }
  }
  return null;
}

export interface ResolvedOfficeRouting {
  mode: 'state_specific' | 'generic';
  routingLabel: string;
  stateCode?: string;
  stateName?: string;
  officerDesignation: string;
  departmentName: string;
  officeLevel: OfficeLevel;
  authoritySummary: string;
  formattedToBlock: string;
  throughChannel: string | null;
  needsSubDistrict: boolean;
  subDistrictTerm: SubDistrictTerm;
  typicalPlace: string;
  onlinePortal?: OnlinePortalSpec;
  onlineNote: string;
  reason: string;
  source?: string;
  needsCscVerificationNote: boolean;
}

function interpolateRoutingTemplate(
  template: string,
  tokens: Record<string, string>
): string {
  return template
    .replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, key: string) => tokens[key] ?? `[${key}]`)
    .replace(/\s+,/g, ',')
    .replace(/,\s*,+/g, ',')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Single source of truth for resolving petition type × state office routing.
 * - For configured states (KA, TN, BR, UP, plus any state added to STATE_ROUTING_REGISTRY):
 *   returns exact state department, officer designation, office level, level-addressed To block,
 *   optional Through: proper-channel line, state portal, and source note.
 * - For all other states (or unknown state): returns the generic office routing and sets
 *   needsCscVerificationNote = true so the UI displays the CSC verification notice.
 */
export function resolveOfficeRouting(
  docType: DocType,
  fields: CaseField[] = [],
  extraTexts: string[] = []
): ResolvedOfficeRouting {
  const genericRule =
    OFFICE_ROUTING_TABLE[docType] || OFFICE_ROUTING_TABLE.public_grievance;
  const loc = extractRoutingLocationParts(fields);
  const stateConfig = detectRoutingState(fields, extraTexts);

  if (stateConfig && stateConfig.entries[docType]) {
    const entry = stateConfig.entries[docType];
    const subDistrictTerm = entry.subDistrictTerm || stateConfig.defaultSubDistrictTerm;
    const subDistrictDisplay = loc.subDistrict || `[${subDistrictTerm}]`;
    const districtDisplay = loc.district || '[District]';
    const rtiDeptDisplay = loc.rtiDepartment || 'Concerned Department';
    const bankDisplay = loc.bankBranch || '[Bank & Branch Name]';
    const policeDisplay =
      loc.policeStation ||
      (loc.subDistrict ? `${loc.subDistrict} Police Station` : '[Local Police Station]');
    const hospitalDisplay = loc.hospital || '[Government Hospital / PHC]';

    const tokens: Record<string, string> = {
      village: loc.village || '[Village/Ward]',
      taluk: subDistrictDisplay,
      block: subDistrictDisplay,
      tehsil: subDistrictDisplay,
      district: districtDisplay,
      state: stateConfig.stateName,
      rtiDepartment: rtiDeptDisplay,
      bankBranch: bankDisplay,
      policeStation: policeDisplay,
      hospital: hospitalDisplay,
    };

    const resolvedAddressLines = entry.addressLines.map((line) =>
      interpolateRoutingTemplate(line, tokens)
    );

    const resolvedThrough = entry.throughChannel
      ? interpolateRoutingTemplate(entry.throughChannel, tokens)
      : null;

    const resolvedDepartment = interpolateRoutingTemplate(
      entry.departmentName,
      tokens
    );

    const formattedToBlock = resolvedThrough
      ? `To,\n${resolvedAddressLines.join('\n')}\n\nThrough: ${resolvedThrough}`
      : `To,\n${resolvedAddressLines.join('\n')}`;

    const authoritySummary = resolvedAddressLines
      .map((line) => line.replace(/[.,]+$/, '').trim())
      .filter(Boolean)
      .join(', ');

    const needsSubDistrict =
      typeof entry.needsSubDistrict === 'boolean'
        ? entry.needsSubDistrict
        : entry.officeLevel === 'taluk' || entry.officeLevel === 'block';

    return {
      mode: 'state_specific',
      routingLabel: `Routing: State-specific (${stateConfig.stateName})`,
      stateCode: stateConfig.stateCode,
      stateName: stateConfig.stateName,
      officerDesignation: entry.officerDesignation,
      departmentName: resolvedDepartment,
      officeLevel: entry.officeLevel,
      authoritySummary,
      formattedToBlock,
      throughChannel: resolvedThrough,
      needsSubDistrict,
      subDistrictTerm,
      typicalPlace: entry.typicalPlace,
      onlinePortal: entry.onlinePortal,
      onlineNote: entry.onlineNote,
      reason: entry.reason,
      source: entry.source,
      needsCscVerificationNote: false,
    };
  }

  // Generic fallback for states not yet in STATE_ROUTING_REGISTRY
  const genericLevel: OfficeLevel =
    docType === 'land_record_correction'
      ? 'taluk'
      : docType === 'wage_complaint'
        ? 'block'
        : docType === 'other_application'
          ? 'taluk'
          : 'district';
  const needsSubDistrict =
    docType === 'land_record_correction' || docType === 'wage_complaint';
  const subDistrictTerm: SubDistrictTerm =
    docType === 'wage_complaint' ? 'Block' : 'Tehsil';

  const suffixParts: string[] = [];
  if (docType === 'rti_application' && loc.rtiDepartment) {
    suffixParts.push(loc.rtiDepartment);
  }
  if (needsSubDistrict && loc.subDistrict) {
    suffixParts.push(loc.subDistrict);
  }
  if (loc.district) {
    suffixParts.push(`${loc.district} District`);
  } else if (loc.location && suffixParts.length === 0) {
    suffixParts.push(loc.location);
  }
  if (loc.state) {
    suffixParts.push(loc.state);
  }

  const authoritySummary =
    suffixParts.length > 0
      ? `${genericRule.officeTitle}, ${suffixParts.join(', ')}`
      : genericRule.officeTitle;

  const addressLines = [
    `The ${genericRule.officeTitle},`,
    ...(suffixParts.length > 0 ? [`${suffixParts.join(', ')}.`] : []),
  ];

  return {
    mode: 'generic',
    routingLabel: 'Routing: Generic, verify at CSC',
    stateName: loc.state || undefined,
    officerDesignation: genericRule.officeTitle,
    departmentName: genericRule.typicalPlace,
    officeLevel: genericLevel,
    authoritySummary,
    formattedToBlock: `To,\n${addressLines.join('\n')}`,
    throughChannel: null,
    needsSubDistrict,
    subDistrictTerm,
    typicalPlace: genericRule.typicalPlace,
    onlinePortal: genericRule.onlinePortal,
    onlineNote: genericRule.onlineNote,
    reason: genericRule.officeReason,
    needsCscVerificationNote: true,
  };
}

