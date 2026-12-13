// Shared post-generation grounding validator and localized date formatter used by
// both server.js and src/utils/* (caseEngine.ts, letterLanguage.ts, App.tsx).
// Compares every claim across the entire petition (Subject, opening paragraph,
// numbered facts, body paragraphs, and closing request) against the collected fields
// and user messages, removing or replacing unsupported claims with [placeholders].

const PLACEHOLDER_ONLY_REGEX = /^\[[^\]\n]+\]\.?$/;
const LABELED_PLACEHOLDER_REGEX = /^[^:\n]{2,45}:\s*\[[^\]\n]+\]\.?$/;

const NON_FACT_SECTION_START_REGEX =
  /^\s*(?:enclosures?|संलग्नक|இணைப்புகள்|সংযুক্তি|జతపరిచినవి|सोबतची\s+कागदपत्रे|ಲಗತ್ತುಗಳು|അനുബന്ധങ്ങൾ|બિડાણ|ਨੱਥੀ\s+ਦਸਤਾਵੇਜ਼|ସଂଲଗ୍ନକ|সংলগ্ন|منسلکات|place|स्थान|இடம்|ಸ್ಥಳ|స్థలం|স্থান|സ്ഥലം|સ્થળ|ਸਥਾਨ|ସ୍ଥାନ|স্থান|مقام|date|दिनांक|தேதி|ದಿನಾಂಕ|తేదీ|তারিখ|തീയതി|તારીખ|ਮਿਤੀ|ତାରିଖ|তাৰিখ|تاریخ|yours\s+faithfully|yours\s+sincerely|भवदीय|भवदीया|தங்கள்\s+உண்மையுள்ள|বিনীত|తమ\s+విధేయుడు|आपला\s+नम्र|ತಮ್ಮ\s+ವಿಶ್ವಾಸಿ|വിശ്വസ്തതയോടെ|આપનો\s+વિશ્વાસુ|ਆਪ\s+ਦਾ\s+ਵਿਸ਼ਵਾਸਪਾਤਰ|ଆପଣଙ୍କର\s+ବିଶ୍ୱସ୍ତ|আপোনাৰ\s+বিশ্বাসী|آپ\s+کا\s+مخلص)\s*[:.,-]?/i;

const SALUTATION_LINE_REGEX =
  /^\s*(?:respected\s+(?:sir|madam|sir\/madam|sir\s+or\s+madam)|dear\s+(?:sir|madam)|sir\/madam|महोदय|महोदया|माननीय|आदरणीय|மதிப்பிற்குரிய|ஐயா|அம்மா|মাননীয়|মহোদয়|గౌరవనీయులైన|अध्यक्ष|आदरणीय|ಗೌರವಾನ್ವಿತ|മാന്യ|માનનીય|ਸਤਿਕਾਰਯੋਗ|ମାନ୍ୟବର|মাননীয়|محترم|جناب)/i;

const SUBJECT_LINE_REGEX =
  /^(\s*(?:subject|sub\.?|विषय|பொருள்|বিষয়|విషయం|ವಿಷಯ|വിഷയം|વિષય|ਵਿਸ਼ਾ|ବିଷୟ|বিষয়|موضوع)\s*[:：-]\s*)(.+)$/i;

const TO_OR_THROUGH_LINE_REGEX =
  /^\s*(?:to|through|प्रेषित|सेवा\s+में|प्रति|அனுப்புநர்|பெறுநர்|மூலம்|বরাবর|মাধ্যমে|కు|द्वारा|ಇವರಿಗೆ|ಪ್ರತಿ|മുഖേന|પ્રતિ|ਵੱਲ|ପ୍ରତି|প্ৰতি|بخدمت)\s*[:,]?$/i;

const NUMBERED_POINT_REGEX = /^(\s*)(\d+|[०-९]+)\.\s+(.*)$/;

const STANDARD_RTI_REQUEST_REGEX =
  /\b(certified\s+cop(?:y|ies)|section\s+(?:6|7|19)\s*\(\d+\)|rti\s+act|name\s+and\s+designation\s+of\s+the\s+officer|action[\s-]*taken\s+(?:report|status)|current\s+status\s+notes|relevant\s+(?:orders|records|files)|inspection\s+of\s+records|free\s+of\s+cost|bpl|below\s+poverty\s+line)\b/i;

const PURE_REQUEST_POINT_REGEX =
  /^\s*(?:i\s+(?:therefore\s+)?(?:hereby\s+|respectfully\s+|earnestly\s+|kindly\s+|humbly\s+)?request|kindly\s+(?:provide|furnish|verify|inspect|issue|restore|release|direct|register|take)|please\s+(?:provide|furnish|verify|inspect|issue|restore|release|direct|register|take))/i;

const PRIOR_ATTEMPT_CLAIM_REGEX =
  /\b(approach(?:ed|ing)?|visit(?:ed|ing)?|went\s+to|gone\s+to|met\s+(?:the\s+)?(?:dealer|official|officer|manager|staff|authorities|authority|bdo|sdm|collector|patwari|tehsildar|tahsildar|sarpanch)|contact(?:ed|ing)?\s+(?:the\s+)?(?:dealer|official|officer|office|bank|shop|authorities|department|customer\s+care)|repeated(?:ly)?\s+(?:visit|complaint|request|follow[\s-]*up|approach|representation|reminder)|several\s+times|multiple\s+times|many\s+times|earlier\s+(?:visit|complaint|application|representation|request)|prior\s+(?:visit|complaint|application|attempt|representation)|previous(?:ly)?\s+(?:visit|complain|appli|submitt|approach)|despite\s+(?:repeated|multiple|several|my|our|earlier|prior)|no\s+corrective\s+action\s+has\s+been\s+taken|no\s+action\s+has\s+been\s+taken|no\s+response\s+has\s+been\s+received|no\s+satisfactory\s+(?:reply|response|action)|dealer\s+and\s+concerned\s+officials|fair\s+price\s+shop\s+dealer\s+and|assured\s+me|turned\s+me\s+away|made\s+several\s+rounds|running\s+from\s+pillar\s+to\s+post)\b|संपर्क\s*किया|मुलाकात\s*की|बार[\s-]*बार\s*(?:शिकायत|चक्कर|अनुरोध|संपर्क)|कई\s*बार\s*(?:गया|गई|शिकायत|संपर्क|कहा)|कोई\s*(?:सुधारात्मक\s*)?कार्रवाई\s*नहीं|कोई\s*जवाब\s*नहीं\s*मिला|कोटेदार\s*(?:तथा|एवं|और)\s*संबंधित\s*अधिकारियों|पहले\s*भी\s*(?:शिकायत|आवेदन)|பலமுறை\s*(?:அணுகி|புகார்|நேரில்)|நியாய\s*விலைக்?\s*கடை\s*(?:விற்பனையாளரை|ஊழியரை)\s*(?:மற்றும்\s*)?(?:சம்பந்தப்பட்ட\s*அதிகாரிகளை)?\s*அணுகி|எந்த\s*(?:நடவடிக்கையும்|பதிலும்)\s*எடுக்கப்படவில்லை/i;

const PRIOR_ATTEMPT_USER_EVIDENCE_REGEX =
  /\b(visit|visited|visiting|went\s+to|gone\s+to|approach|approached|approaching|met\s+(?:the\s+)?(?:dealer|official|officer|manager|bank|office|bdo|sdm|collector|patwari|sarpanch|tehsildar|tahsildar)|spoke\s+to|talked\s+to|asked\s+(?:the\s+)?(?:dealer|shopkeeper|officer|official|manager|bank|office|shop)|complain(?:ed|t\s+earlier|t\s+before|t\s+already)|already\s+(?:applied|submitted|complained|filed|gave|visited|asked|informed|reported)|earlier\s+(?:application|complaint|visit|request|letter)|previous(?:ly)?\s+(?:applied|submitted|visited|complained|filed)|follow[\s-]*up|followed\s+up|reminder|multiple\s+times|several\s+times|many\s+times|twice|thrice|again\s+and\s+again|repeated(?:ly)?|told\s+me|assured|promised|turned\s+away|no\s+reply|no\s+response|no\s+action|30\s+days|thirty\s+days|customer\s+care|emailed|called\s+them)\b|गया\s*था|गई\s*थी|गए\s*थे|मिला\s*था|मिली\s*थी|संपर्क\s*किया|शिकायत\s*की|पहले\s*(?:भी|आवेदन|शिकायत|गया|गई)|बार[\s-]*बार|चक्कर|dafa|baar\s*baar|pehle\s*(?:bhi|gaya|gayi|shikayat|apply)|gaya\s*tha|gayi\s*thi|mila\s*tha|complaint\s*ki|போனேன்|சென்றேன்|கேட்டேன்|புகார்\s*கொடுத்தேன்|முன்பே|பலமுறை|ponaen|ponen|ketaen|ketten|pugaar|munbu|গেছি|অভিযোগ\s*করেছি|వెళ్ళాను|ఫిర్యాదు\s*చేశాను|गेलो\s*होतो|तक्रार\s*केली|ಹೋಗಿದ್ದೆ|ದೂರು\s*ನೀಡಿದ್ದೆ|പോയി|പരാതി\s*നൽകി|ગયો\s*હતો|ફરિયાદ\s*કરી|ਗਿਆ\s*ਸੀ|ਸ਼ਿਕਾਇਤ\s*ਕੀਤੀ|ଯାଇଥିଲି|গৈছিলোঁ|گیا\s*تھا|شکایت\s*کی/i;

const HARDSHIP_CLAIM_REGEX =
  /\b((?:severe|extreme|great|immense|undue|ongoing|serious|acute|grave|tremendous|unbearable)?\s*(?:financial\s+|economic\s+|mental\s+)?hardship|mental\s+agony|acute\s+distress|grave\s+inconvenience|immense\s+suffering|severe\s+(?:distress|difficulty|suffering|inconvenience)|great\s+(?:difficulty|distress|suffering|inconvenience)|causing\s+(?:severe|extreme|great|immense|undue|ongoing|much)?\s*(?:hardship|distress|suffering|difficulty|inconvenience)|unable\s+to\s+(?:feed|buy\s+(?:food|medicines)|meet\s+daily|afford|survive)|struggling\s+to\s+(?:survive|make\s+ends\s+meet|feed)|sole\s+source\s+of\s+(?:income|livelihood)|dependent\s+on\s+this\s+(?:pension|ration|income)\s+for\s+(?:daily|medicines|survival)|affecting\s+(?:my|our)\s+(?:livelihood|daily\s+living|family'?s\s+survival|children'?s\s+education)|in\s+dire\s+need|desperate\s+situation)\b|आर्थिक\s*(?:कठिनाई|संकट|तंगी)|गंभीर\s*(?:परेशानी|कठिनाई|संकट)|अत्यंत\s*(?:कठिनाई|परेशानी)|मानसिक\s*पीड़ा|गुजारा\s*करना\s*मुश्किल|दैनिक\s*जरूरतों|கடும்\s*(?:சிரமம்|சிரமத்தை|அவதி|கஷ்டம்|நெருக்கடி)|மிகுந்த\s*(?:சிரமம்|சிரமத்தை|கஷ்டம்)|பெரும்\s*(?:சிரமம்|அவதி)|பொருளாதார\s*(?:நெருக்கடி|சிரமம்)|மிகவும்\s*சிரமப்படுகிற|வாழ்வாதாரம்\s*பாதிக்கப்ப/i;

const HARDSHIP_USER_EVIDENCE_REGEX =
  /\b(hardship|struggl|difficult|distress|suffer|suffering|agony|starv|hungry|hunger|poor|poverty|afford|borrow|debt|loan|breadwinner|livelihood|dependent|dependents|survive|survival|expense|expenses|medicine|medicines|treatment|school\s*fees|education|cannot\s+eat|can'?t\s+eat|no\s+money|no\s+income|helpless|trouble\s+feeding|very\s+hard|sole\s+source)\b|परेशानी|कठिनाई|कष्ट|दिक्कत|भूख|गरीब|कर्ज|उधार|दवा|इलाज|गुजारा|आर्थिक|தொல்லை|கஷ்டம்|சிரமம்|பசி|மருந்து|கடன்|কষ্ট|অভাব|కష్టం|अडचण|ಕಷ್ಟ|ബുദ്ധിമുട്ട്|મુશ્કેલી|ਮੁਸ਼ਕਲ|ଅସୁବିଧା|অসুবিধা|پریشانی|مشکل/i;

const SOCIOECONOMIC_CLAIM_REGEX =
  /\b(below\s+(?:the\s+)?poverty\s+line|above\s+(?:the\s+)?poverty\s+line|\bbpl\b|\bapl\b|economically\s+weaker\s+section|\bews\b|antyodaya|priority\s+household|poor\s+(?:citizen|family|household|background|farmer|labourer|worker)|impoverished|destitute|low[\s-]*income\s+(?:family|household|citizen|background)|daily[\s-]*wage\s+(?:earner|worker|labourer|laborer)|meager\s+income|marginalized|underprivileged|scheduled\s+caste|scheduled\s+tribe|backward\s+class|\bsc\/st\b|\bobc\b|\bmbc\b)\b|गरीबी\s*रेखा\s*से\s*नीचे|बीपीएल|एपीएल|आर्थिक\s*रूप\s*से\s*कमजोर|अनुसूचित\s*(?:जाति|जनजाति)|पिछड़ा\s*वर्ग|दैनिक\s*मजदूर|வறுமைக்?\s*கோட்டிற்கு(?:க்)?\s*கீழ்|ஏழைக்?\s*குடும்ப|பொருளாதாரத்தில்\s*பின்தங்கிய|பட்டியலின|பிற்படுத்தப்பட்ட|தினக்கூலி/i;

const SOCIOECONOMIC_USER_EVIDENCE_REGEX =
  /\b(bpl|below\s+(?:the\s+)?poverty\s+line|apl|above\s+(?:the\s+)?poverty\s+line|antyodaya|aay|phh|nphh|priority\s+household|poverty|poor|low[\s-]*income|economically\s+weak|ews|daily[\s-]*wage|labourer|laborer|coolie|marginal\s+farmer|small\s+farmer|landless|unemployed|caste|sc|st|obc|mbc|bc|dalit|adivasi|scheduled\s+caste|scheduled\s+tribe|backward\s+class|annual\s+income|monthly\s+income|income)\b|बीपीएल|एपीएल|गरीबी\s*रेखा|गरीब|अंत्योदय|अनुसूचित\s*(?:जाति|जनजाति)|पिछड़ा\s*वर्ग|दैनिक\s*मजदूर|दिहाड़ी|आय|वार्षिक\s*आय|வறுமைக்?\s*கோட்டிற்கு|ஏழை|பட்டியலின|பிற்படுத்தப்பட்ட|தினக்கூலி|வருமானம்/i;

const FAMILY_SIZE_CLAIM_REGEX =
  /\b((?:large\s+|small\s+|dependent\s+|joint\s+)?family\s+of\s+(?:\d+|two|three|four|five|six|seven|eight|nine|ten)\s*(?:members?|persons?|people)?|(?:supporting|feeding|maintaining)\s+a\s+(?:large\s+|dependent\s+)?family|(?:elderly|aged|old)\s+parents|(?:young|small|minor|school[\s-]*going|dependent)\s+children|sole\s+(?:breadwinner|earning\s+member)|many\s+dependents|several\s+dependents)\b|परिवार\s*के\s*(?:\d+|तीन|चार|पांच|पाँच|छह|सात)\s*सदस्य|बड़े\s*परिवार|छोटे\s*बच्चों|वृद्ध\s*माता[\s-]*पिता|एकमात्र\s*कमाने\s*वाले|(?:\d+|ஐந்து|நான்கு|ஆறு)\s*நபர்கள்\s*கொண்ட\s*குடும்பம்|குடும்பத்தின்\s*ஒரே\s*வருமானம்|வயதான\s*பெற்றோர்|சிறு\s*குழந்தைகள்/i;

const FAMILY_SIZE_USER_EVIDENCE_REGEX =
  /\b(family\s+of\s+\d+|family\s+members?|children|kids|son|sons|daughter|daughters|parents|elderly\s+parents|aged\s+parents|dependents?|breadwinner|earning\s+member|large\s+family|joint\s+family|\d+\s+members?)\b|बच्चे|बच्चों|बेटा|बेटी|माता[\s-]*पिता|परिवार\s*में\s*\d+|सदस्य|आश्रित|குழந்தைகள்|மகன்|மகள்|பெற்றோர்|குடும்ப\s*உறுப்பினர்கள்/i;

const HEALTH_CLAIM_REGEX =
  /\b(chronic\s+illness|serious\s+illness|severe\s+illness|poor\s+health|failing\s+health|ailing\s+(?:from|health|parents|wife|husband)?|bedridden|medical\s+(?:condition|ailment|expenses|emergency)|physically\s+(?:disabled|handicapped)|suffering\s+from\s+(?:illness|disease|ailment|health\s+issues|medical\s+problems))\b|गंभीर\s*बीमारी|अस्वस्थ|बिस्तर\s*पर|चिकित्सा\s*खर्च|स्वास्थ्य\s*समस्या|உடல்நலக்?\s*குறைவு|நாள்பட்ட\s*நோய்|மருத்துவச்?\s*செலவு/i;

const HEALTH_USER_EVIDENCE_REGEX =
  /\b(health|ill|illness|sick|disease|medical|hospital|doctor|medicine|medicines|treatment|surgery|cancer|diabetes|heart|bedridden|disabled|disability|handicap|divyang|pregnant|injury|accident|ailing|chronic|bp|sugar\s+patient|paralysis)\b|बीमार|बीमारी|इलाज|दवा|अस्पताल|स्वास्थ्य|दिव्यांग|विकलांग|गर्भवती|உடல்நல|நோய்|மருத்துவ|மருந்து|மருத்துவமனை|மாற்றுத்திறனாளி/i;

const KYC_DOC_CLAIM_REGEX =
  /\b(completed\s+(?:my\s+|our\s+|all\s+)?(?:e-?)?kyc|submitted\s+(?:my\s+|our\s+|all\s+)?(?:required\s+|necessary\s+)?(?:documents|papers|forms|aadhaar|life\s+certificate|(?:e-?)?kyc)|despite\s+(?:full\s+)?(?:(?:e-?)?kyc|aadhaar|document|biometric)\s+(?:compliance|submission|verification|seeding|linking)|life\s+certificate\s+(?:was|has\s+been)\s+submitted|aadhaar\s+(?:was|has\s+been)\s+(?:linked|seeded|verified)|biometric\s+verification\s+(?:was|has\s+been)\s+completed)\b|केवाईसी\s*(?:पूरा|पूर्ण|जमा)|आधार\s*(?:लिंक|जमा|सत्यापन)\s*कर|जीवन\s*प्रमाण\s*पत्र\s*जमा/i;

const KYC_DOC_USER_EVIDENCE_REGEX =
  /\b(kyc|e-?kyc|aadhaar|aadhar|biometric|thumbprint|fingerprint|life\s+certificate|jeevan\s+pramaan|submitted\s+(?:documents|form|papers|application|receipt|proof)|verification\s+(?:done|completed)|verified|seeded|linked)\b|केवाईसी|आधार|जीवन\s*प्रमाण|कागज़|दस्तावेज़|आवेदन\s*जमा|सत्यापन/i;

const MONETARY_AMOUNT_REGEX =
  /(?:(?:Rs\.?|INR|₹)\s*([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*(?:rupees|rs\.?|रुपये|रुपए|ரூபாய்))/gi;

// Localized month tables for all 13 supported Indian languages
export const LOCALIZED_MONTHS = {
  en: [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ],
  hi: [
    'जनवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
    'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर',
  ],
  ta: [
    'ஜனவரி', 'பிப்ரவரி', 'மார்ச்', 'ஏப்ரல்', 'மே', 'ஜூன்',
    'ஜூலை', 'ஆகஸ்ட்', 'செப்டம்பர்', 'அக்டோபர்', 'நவம்பர்', 'டிசம்பர்',
  ],
  kn: [
    'ಜನವರಿ', 'ಫೆಬ್ರವರಿ', 'ಮಾರ್ಚ್', 'ಏಪ್ರಿಲ್', 'ಮೇ', 'ಜೂನ್',
    'ಜುಲೈ', 'ಆಗಸ್ಟ್', 'ಸೆಪ್ಟೆಂಬರ್', 'ಅಕ್ಟೋಬರ್', 'ನವೆಂಬರ್', 'ಡಿಸೆಂಬರ್',
  ],
  te: [
    'జనవరి', 'ఫిబ్రవరి', 'మార్చి', 'ఏప్రిల్', 'మే', 'జూన్',
    'జులై', 'ఆగస్టు', 'సెప్టెంబర్', 'అక్టోబర్', 'నవంబర్', 'డిసెంబర్',
  ],
  bn: [
    'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
    'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
  ],
  mr: [
    'जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून',
    'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर',
  ],
  ml: [
    'ജനുവരി', 'ഫെബ്രുവരി', 'മാർച്ച്', 'ഏപ്രിൽ', 'മേയ്', 'ജൂൺ',
    'ജൂലൈ', 'ഓഗസ്റ്റ്', 'സെപ്റ്റംബർ', 'ഒക്ടോബർ', 'നവംബർ', 'ഡിസംബർ',
  ],
  gu: [
    'જાન્યુઆરી', 'ફેબ્રુઆરી', 'માર્ચ', 'એપ્રિલ', 'મે', 'જૂન',
    'જુલાઈ', 'ઓગસ્ટ', 'સપ્ટેમ્બર', 'ઓક્ટોબર', 'નવેમ્બર', 'ડિસેમ્બર',
  ],
  pa: [
    'ਜਨਵਰੀ', 'ਫਰਵਰੀ', 'ਮਾਰਚ', 'ਅਪ੍ਰੈਲ', 'ਮਈ', 'ਜੂਨ',
    'ਜੁਲਾਈ', 'ਅਗਸਤ', 'ਸਤੰਬਰ', 'ਅਕਤੂਬਰ', 'ਨਵੰਬਰ', 'ਦਸੰਬਰ',
  ],
  or: [
    'ଜାନୁଆରୀ', 'ଫେବୃଆରୀ', 'ମାର୍ଚ୍ଚ', 'ଏପ୍ରିଲ୍', 'ମେ', 'ଜୁନ୍',
    'ଜୁଲାଇ', 'ଅଗଷ୍ଟ', 'ସେପ୍ଟେମ୍ବର', 'ଅକ୍ଟୋବର', 'ନଭେମ୍ବର', 'ଡିସେମ୍ବର',
  ],
  as: [
    'জানুৱাৰী', 'ফেব্ৰুৱাৰী', 'মাৰ্চ', 'এপ্ৰিল', 'মে’', 'জুন',
    'জুলাই', 'আগষ্ট', 'ছেপ্টেম্বৰ', 'অক্টোবৰ', 'নৱেম্বৰ', 'ডিচেম্বৰ',
  ],
  ur: [
    'جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون',
    'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر',
  ],
};

const CANONICAL_MONTH_KEYS = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];

const MONTH_CANONICAL_MAP = new Map([
  ['jan', 'january'],
  ['feb', 'february'],
  ['mar', 'march'],
  ['apr', 'april'],
  ['jun', 'june'],
  ['jul', 'july'],
  ['aug', 'august'],
  ['sep', 'september'],
  ['sept', 'september'],
  ['oct', 'october'],
  ['nov', 'november'],
  ['dec', 'december'],
  ['सितम्बर', 'september'],
  ['नवम्बर', 'november'],
  ['दिसम्बर', 'december'],
  ['ஜூன்', 'june'],
  ['মে', 'may'],
]);

for (const months of Object.values(LOCALIZED_MONTHS)) {
  months.forEach((m, idx) => {
    MONTH_CANONICAL_MAP.set(m.toLowerCase(), CANONICAL_MONTH_KEYS[idx]);
  });
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const ALL_MONTH_TOKENS_SORTED = [...MONTH_CANONICAL_MAP.keys()].sort(
  (a, b) => b.length - a.length
);

const ENGLISH_MONTH_INDEX_MAP = new Map([
  ['january', 0], ['jan', 0],
  ['february', 1], ['feb', 1],
  ['march', 2], ['mar', 2],
  ['april', 3], ['apr', 3],
  ['may', 4],
  ['june', 5], ['jun', 5],
  ['july', 6], ['jul', 6],
  ['august', 7], ['aug', 7],
  ['september', 8], ['sep', 8], ['sept', 8],
  ['october', 9], ['oct', 9],
  ['november', 10], ['nov', 10],
  ['december', 11], ['dec', 11],
]);

const ANY_MONTH_INDEX_MAP = new Map(ENGLISH_MONTH_INDEX_MAP);
for (const months of Object.values(LOCALIZED_MONTHS)) {
  months.forEach((m, idx) => {
    ANY_MONTH_INDEX_MAP.set(m.toLowerCase(), idx);
  });
}
ANY_MONTH_INDEX_MAP.set('सितम्बर', 8);
ANY_MONTH_INDEX_MAP.set('नवम्बर', 10);
ANY_MONTH_INDEX_MAP.set('दिसम्बर', 11);

const NON_ASCII_MONTH_TOKENS = ALL_MONTH_TOKENS_SORTED.filter((t) => /[^\x00-\x7F]/.test(t));
const ASCII_MONTH_TOKENS = ALL_MONTH_TOKENS_SORTED.filter((t) => /^[\x00-\x7F]+$/.test(t));

const MONTH_TOKEN_REGEX = new RegExp(
  `\\b(?:${ASCII_MONTH_TOKENS.map(escapeRegex).join('|')})\\b|(?:${NON_ASCII_MONTH_TOKENS.map(escapeRegex).join('|')})`,
  'gi'
);

const EXPLICIT_DATE_REGEX =
  /\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}(?:st|nd|rd|th)?\s+(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\s+\d{4}|(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2},?\s+\d{4})\b/gi;

const DATE_LINE_PREFIX_REGEX =
  /^(\s*(?:date|दिनांक|தேதி|ದಿನಾಂಕ|తేదీ|তারিখ|തീയതി|તારીખ|ਮਿਤੀ|ତାରିଖ|তাৰিখ|تاریخ)\s*[:：-]\s*)(.+)$/i;

/**
 * Formats a Date (or parseable date string like "13 December 2026") in the given
 * language code's native month name, e.g.:
 *   formatLocalizedDate(new Date(2026, 11, 13), 'ta') => "13 டிசம்பர் 2026"
 *   formatLocalizedDate(new Date(2026, 11, 13), 'hi') => "13 दिसंबर 2026"
 *   formatLocalizedDate(new Date(2026, 11, 13), 'en') => "13 December 2026"
 */
export function formatLocalizedDate(dateInput = new Date(), langCode = 'en') {
  const code =
    typeof langCode === 'string' && LOCALIZED_MONTHS[langCode.toLowerCase().split(/[-_]/)[0]]
      ? langCode.toLowerCase().split(/[-_]/)[0]
      : 'en';
  const months = LOCALIZED_MONTHS[code] || LOCALIZED_MONTHS.en;

  let day;
  let monthIndex;
  let year;

  if (dateInput instanceof Date && !Number.isNaN(dateInput.getTime())) {
    day = dateInput.getDate();
    monthIndex = dateInput.getMonth();
    year = dateInput.getFullYear();
  } else if (typeof dateInput === 'string' && dateInput.trim()) {
    const trimmed = dateInput.trim();
    const dmy = trimmed.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([^\s,0-9]+)\s*,?\s*(\d{4})$/i);
    const mdy = trimmed.match(/^([^\s,0-9]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i);
    const slash = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (dmy && ANY_MONTH_INDEX_MAP.has(dmy[2].toLowerCase())) {
      day = Number(dmy[1]);
      monthIndex = ANY_MONTH_INDEX_MAP.get(dmy[2].toLowerCase());
      year = Number(dmy[3]);
    } else if (mdy && ANY_MONTH_INDEX_MAP.has(mdy[1].toLowerCase())) {
      day = Number(mdy[2]);
      monthIndex = ANY_MONTH_INDEX_MAP.get(mdy[1].toLowerCase());
      year = Number(mdy[3]);
    } else if (slash) {
      day = Number(slash[1]);
      monthIndex = Number(slash[2]) - 1;
      year = Number(slash[3]);
    } else {
      const parsed = new Date(trimmed);
      if (!Number.isNaN(parsed.getTime())) {
        day = parsed.getDate();
        monthIndex = parsed.getMonth();
        year = parsed.getFullYear();
      }
    }
  }

  if (
    day === undefined ||
    monthIndex === undefined ||
    year === undefined ||
    monthIndex < 0 ||
    monthIndex > 11
  ) {
    const now = new Date();
    day = now.getDate();
    monthIndex = now.getMonth();
    year = now.getFullYear();
  }

  return `${day} ${months[monthIndex]} ${year}`;
}

/**
 * Normalizes dates inside a letter (both the Date: line and any DD Month YYYY /
 * Month DD, YYYY dates) into the letter's target language.
 * Example (ta): "தேதி: 13 December 2026" -> "தேதி: 13 டிசம்பர் 2026"
 * Example (hi): "दिनांक: 13 December 2026" -> "दिनांक: 13 दिसंबर 2026"
 */
export function localizeDateInLetter(letter, langCode = 'en', fallbackDate) {
  if (typeof letter !== 'string' || !letter.trim()) return letter || '';
  const code =
    typeof langCode === 'string' && LOCALIZED_MONTHS[langCode.toLowerCase().split(/[-_]/)[0]]
      ? langCode.toLowerCase().split(/[-_]/)[0]
      : 'en';
  const targetMonths = LOCALIZED_MONTHS[code] || LOCALIZED_MONTHS.en;

  const replaceDatesInSegment = (segment) => {
    let out = segment;
    // 1. DD <Month> YYYY (English or any localized month)
    out = out.replace(
      new RegExp(
        `(\\b\\d{1,2})(?:st|nd|rd|th)?\\s+(${ALL_MONTH_TOKENS_SORTED.map(escapeRegex).join('|')})\\s*,?\\s*(\\d{4}\\b)`,
        'gi'
      ),
      (full, d, mon, y) => {
        const idx = ANY_MONTH_INDEX_MAP.get(String(mon).toLowerCase());
        if (idx === undefined) return full;
        return `${Number(d)} ${targetMonths[idx]} ${y}`;
      }
    );
    // 2. <Month> DD, YYYY
    out = out.replace(
      new RegExp(
        `(${ALL_MONTH_TOKENS_SORTED.map(escapeRegex).join('|')})\\s+(\\d{1,2})(?:st|nd|rd|th)?,\\s*(\\d{4}\\b)`,
        'gi'
      ),
      (full, mon, d, y) => {
        const idx = ANY_MONTH_INDEX_MAP.get(String(mon).toLowerCase());
        if (idx === undefined) return full;
        return `${Number(d)} ${targetMonths[idx]} ${y}`;
      }
    );
    return out;
  };

  return letter
    .split('\n')
    .map((line) => {
      const dateLineMatch = line.match(DATE_LINE_PREFIX_REGEX);
      if (dateLineMatch) {
        const [, prefix, rest] = dateLineMatch;
        const localizedRest = replaceDatesInSegment(rest);
        if (localizedRest !== rest) {
          return `${prefix}${localizedRest}`;
        }
        // Handle DD/MM/YYYY or DD-MM-YYYY on the Date: line
        const slash = rest.trim().match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
        if (slash) {
          const mIdx = Number(slash[2]) - 1;
          if (mIdx >= 0 && mIdx <= 11) {
            return `${prefix}${Number(slash[1])} ${targetMonths[mIdx]} ${slash[3]}`;
          }
        }
        if (fallbackDate && /^\[.*date.*\]$/i.test(rest.trim())) {
          return `${prefix}${formatLocalizedDate(fallbackDate, code)}`;
        }
        return line;
      }
      return replaceDatesInSegment(line);
    })
    .join('\n');
}

const NUMBER_WORD_TO_DIGIT = new Map([
  ['one', '1'], ['ek', '1'], ['एक', '1'], ['ஒன்று', '1'],
  ['two', '2'], ['do', '2'], ['दो', '2'], ['இரண்டு', '2'],
  ['three', '3'], ['teen', '3'], ['तीन', '3'], ['மூன்று', '3'],
  ['four', '4'], ['char', '4'], ['चार', '4'], ['நான்கு', '4'],
  ['five', '5'], ['panch', '5'], ['paanch', '5'], ['पांच', '5'], ['पाँच', '5'], ['ஐந்து', '5'],
  ['six', '6'], ['chhah', '6'], ['che', '6'], ['छह', '6'], ['ஆறு', '6'],
  ['seven', '7'], ['saat', '7'], ['सात', '7'], ['ஏழு', '7'],
  ['eight', '8'], ['aath', '8'], ['आठ', '8'], ['எட்டு', '8'],
  ['nine', '9'], ['nau', '9'], ['नौ', '9'],
  ['ten', '10'], ['das', '10'], ['दस', '10'],
  ['eleven', '11'], ['twelve', '12'],
]);

const TRAILING_UNSUPPORTED_HARDSHIP_CLAUSE_REGEX =
  /(?:,\s*(?:which\s+(?:is|has)\s+|thereby\s+)?(?:causing|caused|resulting\s+in|leading\s+to|putting\s+(?:me|us|my\s+family|our\s+family)\s+(?:in|through|under))|\s+(?:which\s+(?:is|has)\s+(?:causing|caused)|thereby\s+causing|and\s+causing))\s+(?:severe|extreme|great|immense|undue|ongoing|serious|acute|grave|much)?\s*(?:financial\s+|economic\s+|mental\s+)?(?:hardship|distress|difficulty|agony|suffering|inconvenience)(?:\s+to\s+(?:me|us|my\s+family|our\s+family|me\s+and\s+my\s+family|my\s+household|our\s+household|local\s+residents))?|,?\s*to\s+(?:relieve|alleviate|ease|end)\s+(?:my|our|the)\s+(?:severe|extreme|great|immense|ongoing|financial|economic)?\s*(?:hardship|distress|suffering|difficulty)/gi;

const TRAILING_UNSUPPORTED_FOLLOWUP_CLAUSE_REGEX =
  /,?\s*despite\s+(?:repeated|multiple|several|numerous|earlier|prior)\s+(?:visits?|complaints?|follow[\s-]*ups?|requests?|reminders?|attempts?|representations?)(?:\s+to\s+[^.,;]+)?/gi;

const TAMIL_HARDSHIP_INLINE_REGEX =
  /,?\s*(?:இதனால்\s*)?(?:எனது\s*குடும்பத்திற்கு\s*|எங்களுக்கு\s*)?(?:கடும்|மிகுந்த|பெரும்)?\s*(?:சிரமம்|சிரமத்தை|அவதி|கஷ்டம்|பொருளாதார\s*நெருக்கடி)\s*(?:ஏற்பட்டுள்ளது|ஏற்படுகிறது|உண்டாகிறது)?/g;

const HINDI_HARDSHIP_INLINE_REGEX =
  /,?\s*(?:जिससे\s*)?(?:मुझे\s*|मेरे\s*परिवार\s*को\s*|हमें\s*)?(?:गंभीर|अत्यंत|आर्थिक)?\s*(?:कठिनाई|परेशानी|संकट)\s*(?:का\s*सामना\s*करना\s*पड़\s*रहा\s*है|हो\s*रही\s*है|हो\s*रहा\s*है)?/g;

const RATION_ITEMS_CONFIG = [
  {
    key: 'rice',
    userRegex: /\brice\b|அரிசி|arisi|चावल|chawal|চাল|బియ్యం|ಅಕ್ಕಿ|അരി|ચોખા|ਚੌਲ|ଚାଉଳ|চাউল|چاول/i,
    localized: {
      en: 'rice',
      ta: 'அரிசி',
      hi: 'चावल',
      kn: 'ಅಕ್ಕಿ',
      te: 'బియ్యం',
      bn: 'চাল',
      mr: 'तांदूळ',
      ml: 'അരി',
      gu: 'ચોખા',
      pa: 'ਚੌਲ',
      or: 'ଚାଉଳ',
      as: 'চাউল',
      ur: 'چاول',
    },
    extraTermEn: 'rice',
  },
  {
    key: 'wheat',
    userRegex: /\bwheat\b|கோதுமை|गेहूँ|गेहूं|गहू|গম|గోధుమ|ಗೋಧಿ|ഗോതമ്പ്|ઘઉં|ਕਣਕ|ଗହମ|گندم/i,
    localized: { en: 'wheat', ta: 'கோதுமை', hi: 'गेहूँ' },
    extraTermEn: 'wheat',
  },
  {
    key: 'sugar',
    userRegex: /\bsugar\b|சர்க்கரை|चीनी|साखर|চিনি|చక్కెర|ಸಕ್ಕರೆ|പഞ്ചസാര|ખાંડ|ਖੰਡ|ଚିନି|چینی/i,
    localized: { en: 'sugar', ta: 'சர்க்கரை', hi: 'चीनी' },
    extraTermEn: 'sugar',
  },
  {
    key: 'kerosene',
    userRegex: /\bkerosene\b|மண்ணெண்ணெய்|मिट्टी\s*का\s*तेल|કેરોસીન|ಕೆರೋಸಿನ್/i,
    localized: { en: 'kerosene', ta: 'மண்ணெண்ணெய்', hi: 'मिट्टी का तेल' },
    extraTermEn: 'kerosene',
  },
  {
    key: 'dal',
    userRegex: /\b(?:dal|daal|lentils?|pulses?|toor|tur)\b|பருப்பு|दाल|डाळ|ডাল|పప్పు|ಬೇಳೆ/i,
    localized: { en: 'pulses', ta: 'பருப்பு', hi: 'दाल' },
    extraTermEn: 'dal|pulses|lentils',
  },
  {
    key: 'oil',
    userRegex: /\b(?:cooking\s+|palm\s+|edible\s+)?oil\b|எண்ணெய்|तेल|তেল|నూనె|ಎಣ್ಣೆ/i,
    localized: { en: 'oil', ta: 'எண்ணெய்', hi: 'तेल' },
    extraTermEn: '(?:cooking\\s+|palm\\s+|edible\\s+)?oil',
  },
];

const GENERAL_ESSENTIAL_COMMODITIES_USER_REGEX =
  /\b(essential\s+commodit(?:y|ies)|ration\s+items|groceries|all\s+ration\s+items|food\s+grains?)\b|அத்தியாவசியப்?\s*பொருட்கள்|आवश्यक\s*वस्तु(?:एँ|एं|ओं)|खाद्यान्न/i;

const EMBELLISHING_ADJECTIVES = [
  'severe',
  'extreme',
  'grave',
  'acute',
  'dire',
  'desperate',
  'immense',
  'tremendous',
  'unbearable',
  'crippling',
  'devastating',
  'destitute',
  'impoverished',
  'helpless',
  'pathetic',
  'miserable',
  'woeful',
  'inordinate',
  'inexplicable',
  'arbitrary',
  'arbitrarily',
  'callous',
  'unlawful',
  'unjustly',
  'illegally',
];

function detectDominantScriptLang(text, explicitLang) {
  if (typeof explicitLang === 'string' && LOCALIZED_MONTHS[explicitLang.toLowerCase().split(/[-_]/)[0]]) {
    return explicitLang.toLowerCase().split(/[-_]/)[0];
  }
  const counts = {
    hi: (text.match(/[\u0900-\u097F]/g) || []).length,
    ta: (text.match(/[\u0B80-\u0BFF]/g) || []).length,
    kn: (text.match(/[\u0C80-\u0CFF]/g) || []).length,
    te: (text.match(/[\u0C00-\u0C7F]/g) || []).length,
    bn: (text.match(/[\u0980-\u09FF]/g) || []).length,
    ml: (text.match(/[\u0D00-\u0D7F]/g) || []).length,
    gu: (text.match(/[\u0A80-\u0AFF]/g) || []).length,
    pa: (text.match(/[\u0A00-\u0A7F]/g) || []).length,
    or: (text.match(/[\u0B00-\u0B7F]/g) || []).length,
    ur: (text.match(/[\u0600-\u06FF]/g) || []).length,
    en: (text.match(/[A-Za-z]/g) || []).length,
  };
  let best = 'en';
  let max = counts.en;
  for (const [k, v] of Object.entries(counts)) {
    if (k !== 'en' && v > max) {
      best = k;
      max = v;
    }
  }
  return best;
}

function getPlaceholder(kind, lang) {
  if (lang === 'hi' || lang === 'mr') {
    switch (kind) {
      case 'prior_attempt':
        return '[यदि पहले कोई शिकायत या कार्यालय में संपर्क किया हो, तो यहाँ लिखें]';
      case 'hardship':
        return '[यदि इससे कोई विशेष कठिनाई हो रही हो, तो यहाँ लिखें]';
      case 'kyc_doc':
        return '[यदि पहले कोई दस्तावेज़ या सत्यापन जमा किया हो, तो यहाँ लिखें]';
      case 'amount':
        return '[सही राशि यहाँ लिखें, यदि लागू हो]';
      case 'date':
        return '[सही तिथि या अवधि यहाँ लिखें, यदि ज्ञात हो]';
      case 'socioeconomic':
        return '[यदि श्रेणी या आय का विवरण लागू हो, तो यहाँ लिखें]';
      case 'family_size':
        return '[यदि परिवार के सदस्यों का विवरण लागू हो, तो यहाँ लिखें]';
      case 'health':
        return '[यदि कोई स्वास्थ्य संबंधी विवरण लागू हो, तो यहाँ लिखें]';
      default:
        return '[कोई अन्य आवश्यक विवरण यहाँ लिखें, यदि हो]';
    }
  }
  if (lang === 'ta') {
    switch (kind) {
      case 'prior_attempt':
        return '[முன்னதாக ஏதேனும் புகார் அல்லது அலுவலகத்தை அணுகியிருந்தால் இங்கே குறிப்பிடவும்]';
      case 'hardship':
        return '[ஏதேனும் தனிப்பட்ட சிரமம் இருந்தால் இங்கே குறிப்பிடவும்]';
      case 'kyc_doc':
        return '[முன்னதாக சமர்ப்பித்த ஆவணங்கள் ஏதேனும் இருந்தால் இங்கே குறிப்பிடவும்]';
      case 'amount':
        return '[சரியான தொகையை இங்கே குறிப்பிடவும், இருந்தால்]';
      case 'date':
        return '[தொடர்புடைய தேதி அல்லது கால அளவை இங்கே குறிப்பிடவும், தெரிந்தால்]';
      case 'socioeconomic':
        return '[பொருந்தினால் குடும்பப் பிரிவு விவரத்தை இங்கே குறிப்பிடவும்]';
      case 'family_size':
        return '[பொருந்தினால் குடும்ப உறுப்பினர் விவரத்தை இங்கே குறிப்பிடவும்]';
      case 'health':
        return '[பொருந்தினால் உடல்நல விவரத்தை இங்கே குறிப்பிடவும்]';
      default:
        return '[தேவையான கூடுதல் விவரம் ஏதேனும் இருந்தால் இங்கே குறிப்பிடவும்]';
    }
  }
  switch (kind) {
    case 'prior_attempt':
      return '[Mention any earlier visits or complaints, if any]';
    case 'hardship':
      return '[Mention any personal or family hardship caused, if any]';
    case 'kyc_doc':
      return '[Mention any documents or verification already submitted, if any]';
    case 'amount':
      return '[Mention exact amount, if any]';
    case 'date':
      return '[Mention relevant date or duration, if any]';
    case 'socioeconomic':
      return '[Mention card category or income details, if applicable]';
    case 'family_size':
      return '[Mention family details, if applicable]';
    case 'health':
      return '[Mention health details, if applicable]';
    default:
      return '[Mention any additional relevant details, if any]';
  }
}

function extractNumbersSet(text) {
  const nums = new Set();
  const digitMatches = text.match(/\d[\d,]*(?:\.\d+)?/g) || [];
  for (const raw of digitMatches) {
    nums.add(raw.replace(/,/g, ''));
  }
  const words = text.toLowerCase().split(/[^a-z\u0900-\u0DFF]+/);
  for (const w of words) {
    const mapped = NUMBER_WORD_TO_DIGIT.get(w);
    if (mapped) nums.add(mapped);
  }
  return nums;
}

function extractMonthsSet(text) {
  const months = new Set();
  const matches = text.match(MONTH_TOKEN_REGEX) || [];
  for (const m of matches) {
    const canon = MONTH_CANONICAL_MAP.get(m.toLowerCase());
    if (canon) months.add(canon);
  }
  return months;
}

function splitIntoSentences(text) {
  const protectedText = text.replace(
    /\b(Rs|No|Dr|Mr|Mrs|Ms|Smt|Shri|St|Dist|Sr|Jr)\./gi,
    '$1__DOT__'
  );
  const parts = protectedText
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.replace(/__DOT__/g, '.').trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [text];
}

function normalizePunctuationSpacing(text) {
  return text
    .replace(/\(\s*\)/g, '')
    .replace(/,\s*,+/g, ',')
    .replace(/\s+,/g, ',')
    .replace(/,\s*\./g, '.')
    .replace(/\s+\./g, '.')
    .replace(/,\s*:/g, ':')
    .replace(/\b(and|or)\s*\./gi, '.')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[,;\s]+/, '')
    .trim();
}

function stripUnsupportedSocioeconomicInline(text, evidence) {
  if (evidence.hasSocioeconomic) return text;
  if (evidence.docType === 'rti_application' && STANDARD_RTI_REQUEST_REGEX.test(text)) {
    return text;
  }

  let cleaned = text;
  // Appositive clauses like "I, Murugan, a citizen below the poverty line, residing at..."
  cleaned = cleaned.replace(
    /,\s*(?:a\s+)?(?:poor\s+|destitute\s+|impoverished\s+)?(?:citizen|resident|applicant|beneficiary|cardholder|family|household|person)\s+(?:belonging\s+to\s+(?:the\s+)?)?(?:living\s+)?(?:below\s+the\s+poverty\s+line|above\s+the\s+poverty\s+line|BPL|APL|economically\s+weaker\s+section|EWS|SC\/ST|OBC|scheduled\s+caste|scheduled\s+tribe)(?:\s*\(\s*(?:BPL|APL|EWS)\s*\))?(?:\s+category)?\s*(?=,)/gi,
    ''
  );
  cleaned = cleaned.replace(
    /,?\s*(?:who\s+(?:is|am)\s+(?:a\s+)?|belonging\s+to\s+(?:the\s+)?|falling\s+under\s+(?:the\s+)?|coming\s+from\s+(?:a\s+)?)(?:below\s+(?:the\s+)?poverty\s+line|above\s+(?:the\s+)?poverty\s+line|BPL|APL|economically\s+weaker\s+section|EWS|poor|low[\s-]*income|daily[\s-]*wage|marginalized|underprivileged|backward\s+class|scheduled\s+caste|scheduled\s+tribe|SC\/ST|SC|ST|OBC|MBC)(?:\s*\(\s*(?:BPL|APL|EWS)\s*\))?(?:\s+(?:category|family|household|background|status|citizen|community))?/gi,
    ''
  );
  // Standalone modifiers before nouns like "BPL Ration Card" or "poor family"
  cleaned = cleaned.replace(
    /\b(?:below\s+(?:the\s+)?poverty\s+line|above\s+(?:the\s+)?poverty\s+line|BPL|APL|EWS|poor|impoverished|destitute|low[\s-]*income|economically\s+weak(?:er)?)\s+(?=(?:ration\s+card|card|family|household|citizen|beneficiary|cardholder|applicant|farmer|worker))/gi,
    ''
  );
  // Parenthetical (BPL) / (APL)
  cleaned = cleaned.replace(/\s*\(\s*(?:BPL|APL|Below\s+Poverty\s+Line|Above\s+Poverty\s+Line)\s*\)/gi, '');
  // Tamil socioeconomic appositives
  cleaned = cleaned.replace(
    /,?\s*வறுமைக்?\s*கோட்டிற்கு(?:க்)?\s*கீழ்\s*(?:வாழும்|உள்ள|இருக்கும்)\s*(?:குடிமகன்|குடும்பம்|குடும்பத்தைச்\s*சேர்ந்த|நபர்|மனுதாரர்)?\s*,?/g,
    ' '
  );
  // Hindi socioeconomic appositives
  cleaned = cleaned.replace(
    /,?\s*गरीबी\s*रेखा\s*से\s*नीचे\s*(?:जीवन\s*यापन\s*करने\s*वाले|आने\s*वाले|रहने\s*वाले|का|की|के)?\s*(?:नागरिक|परिवार|आवेदक)?\s*,?/g,
    ' '
  );
  return cleaned;
}

function stripUnsupportedExtraItemsInline(text, evidence, lang) {
  if (evidence.hasGeneralEssential) return text;
  const mentioned = evidence.mentionedRationItems;
  if (mentioned.length === 0) {
    // User did not mention "essential commodities" or specific ration items
    let cleaned = text;
    cleaned = cleaned.replace(
      /\s*(?:,|and|along\s+with)\s+(?:other\s+)?(?:essential\s+(?:food\s+|ration\s+)?commodit(?:y|ies)|other\s+ration\s+items)/gi,
      ''
    );
    cleaned = cleaned.replace(
      /\s*மற்றும்\s*(?:பிற\s*)?அத்தியாவசியப்?\s*பொருட்கள்/g,
      ''
    );
    cleaned = cleaned.replace(
      /\s*(?:तथा|एवं|और)\s*(?:अन्य\s*)?आवश्यक\s*वस्तु(?:एँ|एं|ओं)/g,
      ''
    );
    return cleaned;
  }

  // User named specific item(s), e.g., ONLY rice!
  const localMentioned = mentioned
    .map((key) => {
      const cfg = RATION_ITEMS_CONFIG.find((c) => c.key === key);
      return cfg?.localized?.[lang] || cfg?.localized?.en || key;
    })
    .join(', ');

  let cleaned = text;

  // 1. Strip "and other essential commodities" / "and essential commodities" / "along with other essential commodities"
  cleaned = cleaned.replace(
    /\s*(?:,|and|along\s+with)\s+(?:other\s+)?essential\s+(?:food\s+|ration\s+)?commodit(?:y|ies)/gi,
    ''
  );
  // 2. Replace "essential commodities (such as / including rice...)" -> mentioned items
  cleaned = cleaned.replace(
    /\b(?:other\s+)?essential\s+(?:food\s+|ration\s+)?commodit(?:y|ies)(?:\s+(?:such\s+as|like|including)\s+[^.,;\n]+)?/gi,
    localMentioned
  );
  // 3. Replace generic "monthly food grain supply" / "food grains" when user only mentioned rice
  if (mentioned.length === 1 && mentioned[0] === 'rice') {
    cleaned = cleaned.replace(
      /\bfood\s*grains?\s+and\s+(?:other\s+)?essential\s+commodit(?:y|ies)/gi,
      localMentioned
    );
  }
  // 4. Tamil "மற்றும் பிற அத்தியாவசியப் பொருட்கள்" / standalone "அத்தியாவசியப் பொருட்கள்"
  cleaned = cleaned.replace(
    /\s*(?:மற்றும்\s*)?(?:பிற\s*|மற்ற\s*)?அத்தியாவசியப்?\s*பொருட்கள்/g,
    (full) => (/மற்றும்|பிற|மற்ற/.test(full) ? '' : localMentioned)
  );
  // 5. Hindi "एवं अन्य आवश्यक वस्तुएँ" / standalone "आवश्यक वस्तुएँ"
  cleaned = cleaned.replace(
    /\s*(?:(?:तथा|एवं|और)\s*)?(?:अन्य\s*)?आवश्यक\s*वस्तु(?:एँ|एं|ओं)/g,
    (full) => (/तथा|एवं|और|अन्य/.test(full) ? '' : localMentioned)
  );

  // 6. Strip unmentioned specific ration items in lists (e.g., "rice, wheat, and sugar" -> "rice")
  for (const cfg of RATION_ITEMS_CONFIG) {
    if (mentioned.includes(cfg.key)) continue;
    const itemRe = new RegExp(
      `(?:,\\s*(?:and\\s+)?|\\s+and\\s+)\\b(?:${cfg.extraTermEn})\\b`,
      'gi'
    );
    cleaned = cleaned.replace(itemRe, '');
    const leadingItemRe = new RegExp(
      `\\b(?:${cfg.extraTermEn})\\b\\s*(?:,|and)\\s*`,
      'gi'
    );
    cleaned = cleaned.replace(leadingItemRe, '');
  }

  return cleaned;
}

function stripUnsupportedFamilyAndHealthInline(text, evidence) {
  let cleaned = text;
  if (!evidence.hasFamilySize) {
    cleaned = cleaned.replace(
      /,?\s*(?:and\s+)?(?:support(?:ing)?|feed(?:ing)?|maintain(?:ing)?|with|consisting\s+of)\s+(?:a\s+)?(?:large\s+|small\s+|dependent\s+|joint\s+)?family\s+of\s+(?:\d+|two|three|four|five|six|seven|eight|nine|ten)\s*(?:members?|persons?|people)?(?:\s+(?:including|with)\s+(?:elderly|aged|young|small|minor|dependent)\s+(?:parents|children|members))?/gi,
      ''
    );
    cleaned = cleaned.replace(
      /,?\s*(?:including|with)\s+(?:elderly\s+parents|aged\s+parents|young\s+children|small\s+children|school[\s-]*going\s+children|minor\s+children|dependent\s+children)/gi,
      ''
    );
    cleaned = cleaned.replace(
      /,?\s*(?:being\s+the\s+|as\s+the\s+)?sole\s+(?:breadwinner|earning\s+member)(?:\s+of\s+(?:my|the|our)\s+family)?/gi,
      ''
    );
  }
  if (!evidence.hasHealth && evidence.docType !== 'health_service_complaint') {
    cleaned = cleaned.replace(
      /,?\s*(?:who\s+(?:is|am)\s+|being\s+)?(?:suffering\s+from\s+(?:chronic\s+|serious\s+|severe\s+)?(?:illness|ailment|poor\s+health|health\s+issues|medical\s+problems)|ailing|bedridden|in\s+poor\s+health|physically\s+disabled)/gi,
      ''
    );
  }
  return cleaned;
}

function stripUnsupportedAdjectivesInline(text, evidence) {
  let cleaned = text;
  const lowerCorpus = evidence.corpus.toLowerCase();
  for (const adj of EMBELLISHING_ADJECTIVES) {
    if (lowerCorpus.includes(adj)) continue;
    const adjRe = new RegExp(`\\b${adj}\\s+`, 'gi');
    cleaned = cleaned.replace(adjRe, '');
  }
  return cleaned;
}

function stripUnsupportedInlineClauses(text, evidence, lang, options = {}) {
  const { preserveEndingPunctuation = true } = options;
  let cleaned = text;

  // 1. Socioeconomic / BPL / APL / caste inline clauses
  cleaned = stripUnsupportedSocioeconomicInline(cleaned, evidence);

  // 2. Extra items / "essential commodities" inline replacement/stripping
  cleaned = stripUnsupportedExtraItemsInline(cleaned, evidence, lang);

  // 3. Family size & health inline clauses
  cleaned = stripUnsupportedFamilyAndHealthInline(cleaned, evidence);

  // 4. Trailing/embedded hardship clauses (English, Tamil, Hindi)
  if (!evidence.hasHardship) {
    if (TRAILING_UNSUPPORTED_HARDSHIP_CLAUSE_REGEX.test(cleaned)) {
      TRAILING_UNSUPPORTED_HARDSHIP_CLAUSE_REGEX.lastIndex = 0;
      cleaned = cleaned.replace(TRAILING_UNSUPPORTED_HARDSHIP_CLAUSE_REGEX, '');
    }
    if (TAMIL_HARDSHIP_INLINE_REGEX.test(cleaned)) {
      TAMIL_HARDSHIP_INLINE_REGEX.lastIndex = 0;
      cleaned = cleaned.replace(TAMIL_HARDSHIP_INLINE_REGEX, '');
    }
    if (HINDI_HARDSHIP_INLINE_REGEX.test(cleaned)) {
      HINDI_HARDSHIP_INLINE_REGEX.lastIndex = 0;
      cleaned = cleaned.replace(HINDI_HARDSHIP_INLINE_REGEX, '');
    }
  }

  // 5. Trailing/embedded prior follow-up clauses
  if (!evidence.hasPriorAttempt && TRAILING_UNSUPPORTED_FOLLOWUP_CLAUSE_REGEX.test(cleaned)) {
    TRAILING_UNSUPPORTED_FOLLOWUP_CLAUSE_REGEX.lastIndex = 0;
    cleaned = cleaned.replace(TRAILING_UNSUPPORTED_FOLLOWUP_CLAUSE_REGEX, '');
  }

  // 6. Unsupported hyperbolic adjectives (e.g. "arbitrarily", "severe", "dire")
  cleaned = stripUnsupportedAdjectivesInline(cleaned, evidence);

  cleaned = normalizePunctuationSpacing(cleaned);
  if (
    preserveEndingPunctuation &&
    cleaned &&
    !/[.!?।:\]]$/.test(cleaned) &&
    /[.!?।]$/.test(text.trim())
  ) {
    cleaned = `${cleaned}.`;
  }
  return cleaned;
}

function findUnsupportedClaimKind(text, evidence) {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (PLACEHOLDER_ONLY_REGEX.test(trimmed) || LABELED_PLACEHOLDER_REGEX.test(trimmed)) {
    return null;
  }
  if (evidence.docType === 'rti_application' && STANDARD_RTI_REQUEST_REGEX.test(trimmed)) {
    return null;
  }

  // 1. Prior visits / approaches / complaints not mentioned by the user
  if (PRIOR_ATTEMPT_CLAIM_REGEX.test(trimmed) && !evidence.hasPriorAttempt) {
    return 'prior_attempt';
  }

  // 2. Hardship / distress / livelihood impact not mentioned by the user
  if (HARDSHIP_CLAIM_REGEX.test(trimmed) && !evidence.hasHardship) {
    return 'hardship';
  }

  // 3. Income / caste / BPL / APL status not mentioned by the user
  if (SOCIOECONOMIC_CLAIM_REGEX.test(trimmed) && !evidence.hasSocioeconomic) {
    return 'socioeconomic';
  }

  // 4. Family size / dependents not mentioned by the user
  if (FAMILY_SIZE_CLAIM_REGEX.test(trimmed) && !evidence.hasFamilySize) {
    return 'family_size';
  }

  // 5. Health / medical claims not mentioned by the user
  if (
    evidence.docType !== 'health_service_complaint' &&
    HEALTH_CLAIM_REGEX.test(trimmed) &&
    !evidence.hasHealth
  ) {
    return 'health';
  }

  // Pure request sentences are allowed once unsupported inline clauses above are stripped
  if (PURE_REQUEST_POINT_REGEX.test(trimmed)) {
    return null;
  }

  // 6. KYC / document submission / verification compliance not mentioned by the user
  if (KYC_DOC_CLAIM_REGEX.test(trimmed) && !evidence.hasKycDoc) {
    return 'kyc_doc';
  }

  // 7. Specific monetary amounts not mentioned by the user (allow statutory RTI Rs. 10)
  MONETARY_AMOUNT_REGEX.lastIndex = 0;
  let amtMatch;
  while ((amtMatch = MONETARY_AMOUNT_REGEX.exec(trimmed)) !== null) {
    const rawNum = (amtMatch[1] || amtMatch[2] || '').replace(/,/g, '');
    if (!rawNum) continue;
    if (evidence.docType === 'rti_application' && rawNum === '10') continue;
    if (!evidence.numbers.has(rawNum)) {
      return 'amount';
    }
  }

  // 8. Explicit calendar dates (e.g. "15 January 2025" or "12/03/2025") not in user corpus or todayDate
  EXPLICIT_DATE_REGEX.lastIndex = 0;
  let dateMatch;
  while ((dateMatch = EXPLICIT_DATE_REGEX.exec(trimmed)) !== null) {
    const rawDate = dateMatch[1];
    const dateNums = extractNumbersSet(rawDate);
    const dateMonths = extractMonthsSet(rawDate);
    const allNumsSupported = [...dateNums].every((n) => evidence.numbers.has(n));
    const allMonthsSupported = [...dateMonths].every((m) => evidence.months.has(m));
    if (!allNumsSupported || !allMonthsSupported) {
      return 'date';
    }
  }

  // 9. Specific "since/from/in <Month>" claims where the month was never mentioned by the user
  const monthEventMatch = trimmed.match(
    /\b(?:since|from|in|on|dated|during)\s+(january|february|march|april|may|june|july|august|september|october|november|december)\b/i
  );
  if (monthEventMatch?.[1]) {
    const canonMonth = MONTH_CANONICAL_MAP.get(monthEventMatch[1].toLowerCase());
    if (canonMonth && !evidence.months.has(canonMonth)) {
      return 'date';
    }
  }

  return null;
}

function groundParagraphText(text, evidence, lang, isNumberedPoint) {
  const sentences = splitIntoSentences(text);

  if (sentences.length > 1) {
    let modified = false;
    const keptSentences = [];
    let replacedKind = null;

    for (const sentence of sentences) {
      const inlineCleaned = stripUnsupportedInlineClauses(sentence, evidence, lang);
      if (inlineCleaned !== sentence) {
        modified = true;
      }
      const unsupportedKind = findUnsupportedClaimKind(inlineCleaned, evidence);
      if (unsupportedKind) {
        modified = true;
        replacedKind = replacedKind || unsupportedKind;
      } else if (inlineCleaned) {
        keptSentences.push(inlineCleaned);
      }
    }

    if (!modified) {
      return { changed: false, text, reason: null };
    }

    const replacementBody =
      keptSentences.length > 0
        ? keptSentences.join(' ')
        : isNumberedPoint
          ? getPlaceholder(replacedKind || 'general', lang)
          : '';

    return {
      changed: true,
      text: replacementBody,
      reason: replacedKind || 'unsupported_clause',
    };
  }

  // Single-sentence line/paragraph
  const inlineCleaned = stripUnsupportedInlineClauses(text, evidence, lang);
  const unsupportedKind = findUnsupportedClaimKind(inlineCleaned, evidence);

  if (unsupportedKind) {
    const replacement = isNumberedPoint
      ? getPlaceholder(unsupportedKind, lang)
      : '';
    return {
      changed: true,
      text: replacement,
      reason: unsupportedKind,
    };
  }

  if (inlineCleaned !== text) {
    return {
      changed: true,
      text: inlineCleaned,
      reason: 'unsupported_clause',
    };
  }

  return { changed: false, text, reason: null };
}

/**
 * Checks EVERY claim across the petition (Subject line, opening paragraph,
 * numbered points, narrative paragraphs, and closing request) against collected
 * fields and user messages. Removes unsupported inline embellishments and
 * replaces unsupported standalone claims with clear [bracketed placeholders].
 */
export function enforceLetterGrounding(letter, context = {}) {
  if (typeof letter !== 'string' || !letter.trim()) {
    return { letter: letter || '', replacedPoints: [] };
  }

  const fields = Array.isArray(context.fields) ? context.fields : [];
  const userMessages = Array.isArray(context.userMessages) ? context.userMessages : [];
  const docType = typeof context.docType === 'string' ? context.docType : '';
  const todayDate = typeof context.todayDate === 'string' ? context.todayDate : '';
  const explicitLang = typeof context.letterLanguage === 'string' ? context.letterLanguage : '';

  const filledFieldChunks = fields
    .filter(
      (f) =>
        f &&
        typeof f.value === 'string' &&
        f.value.trim().length > 0 &&
        !/^\[.*\]$/.test(f.value.trim())
    )
    .map((f) => `${f.label || ''}: ${f.value}`);

  const priorAttemptFieldFilled = fields.some(
    (f) =>
      f &&
      typeof f.label === 'string' &&
      /prior|attempt|visit|earlier|follow/i.test(f.label) &&
      typeof f.value === 'string' &&
      f.value.trim().length > 0 &&
      !/^\[.*\]$/.test(f.value.trim())
  );

  const corpus = [...userMessages, ...filledFieldChunks].join('\n');
  if (!corpus.trim()) {
    return { letter, replacedPoints: [] };
  }

  const mentionedRationItems = RATION_ITEMS_CONFIG.filter((cfg) =>
    cfg.userRegex.test(corpus)
  ).map((cfg) => cfg.key);

  const evidence = {
    docType,
    corpus,
    hasPriorAttempt: priorAttemptFieldFilled || PRIOR_ATTEMPT_USER_EVIDENCE_REGEX.test(corpus),
    hasHardship: HARDSHIP_USER_EVIDENCE_REGEX.test(corpus),
    hasSocioeconomic: SOCIOECONOMIC_USER_EVIDENCE_REGEX.test(corpus),
    hasFamilySize: FAMILY_SIZE_USER_EVIDENCE_REGEX.test(corpus),
    hasHealth: HEALTH_USER_EVIDENCE_REGEX.test(corpus),
    hasKycDoc: KYC_DOC_USER_EVIDENCE_REGEX.test(corpus),
    mentionedRationItems,
    hasGeneralEssential: GENERAL_ESSENTIAL_COMMODITIES_USER_REGEX.test(corpus),
    numbers: extractNumbersSet(`${corpus}\n${todayDate}`),
    months: extractMonthsSet(`${corpus}\n${todayDate}`),
  };

  const lang = detectDominantScriptLang(letter, explicitLang);
  const lines = letter.split('\n');
  const outLines = [];
  const replacedPoints = [];
  let inNonFactSection = false;
  let seenSalutation = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    if (NON_FACT_SECTION_START_REGEX.test(line)) {
      inNonFactSection = true;
    }

    if (inNonFactSection) {
      outLines.push(line);
      continue;
    }

    // Subject line: strip unsupported BPL/APL, essential commodities, extra items, hyperbolic adjectives
    const subjectMatch = line.match(SUBJECT_LINE_REGEX);
    if (subjectMatch) {
      const [, prefix, subjectBody] = subjectMatch;
      const cleanedSubject = stripUnsupportedInlineClauses(subjectBody, evidence, lang, {
        preserveEndingPunctuation: false,
      });
      if (cleanedSubject !== subjectBody && cleanedSubject) {
        replacedPoints.push({
          number: 'subject',
          original: subjectBody,
          replacement: cleanedSubject,
          reason: 'unsupported_clause',
        });
        outLines.push(`${prefix}${cleanedSubject}`);
      } else {
        outLines.push(line);
      }
      continue;
    }

    if (SALUTATION_LINE_REGEX.test(line)) {
      seenSalutation = true;
      outLines.push(line);
      continue;
    }

    const match = line.match(NUMBERED_POINT_REGEX);
    if (match) {
      const [, indent, pointNum, rawContent] = match;
      const content = rawContent.trim();

      const labelMatch = content.match(
        /^([A-Za-z\u0900-\u0DFF\s/()-]{2,35}):\s+(.+)$/
      );
      const labelPrefix = labelMatch ? `${labelMatch[1]}: ` : '';
      const bodyText = labelMatch ? labelMatch[2].trim() : content;

      const grounded = groundParagraphText(bodyText, evidence, lang, true);
      if (grounded.changed) {
        const replacementLine = `${indent}${pointNum}. ${labelPrefix}${grounded.text}`;
        replacedPoints.push({
          number: pointNum,
          original: content,
          replacement: `${labelPrefix}${grounded.text}`,
          reason: grounded.reason || 'unsupported_clause',
        });
        outLines.push(replacementLine);
      } else {
        outLines.push(line);
      }
      continue;
    }

    // Unnumbered body paragraphs (after salutation, before Enclosures/Place/Date/Closing)
    if (seenSalutation && line.trim().length > 0 && !TO_OR_THROUGH_LINE_REGEX.test(line)) {
      const trimmed = line.trim();
      const grounded = groundParagraphText(trimmed, evidence, lang, false);
      if (grounded.changed) {
        replacedPoints.push({
          number: `body_${i + 1}`,
          original: trimmed,
          replacement: grounded.text,
          reason: grounded.reason || 'unsupported_clause',
        });
        if (grounded.text) {
          outLines.push(grounded.text);
        }
        // If entire unnumbered paragraph was pure unsupported embellishment, omit it cleanly
        continue;
      }
    }

    outLines.push(line);
  }

  // Collapse any triple blank lines left after removing a pure-embellishment paragraph
  const cleanedLetter = outLines.join('\n').replace(/\n{3,}/g, '\n\n');

  return {
    letter: cleanedLetter,
    replacedPoints,
  };
}

export function groundLetterToUserFacts(letter, context = {}) {
  return enforceLetterGrounding(letter, context).letter;
}
