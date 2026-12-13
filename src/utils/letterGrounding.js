// Shared post-generation grounding validator used by both server.js and src/utils/caseEngine.ts.
// Compares each numbered point in the generated letter against the collected fields and
// user messages, replacing unsupported claims (prior visits, complaints, dates, amounts,
// hardships, or unmentioned actions) with clear [bracketed placeholders].

const PLACEHOLDER_ONLY_REGEX = /^\[[^\]\n]+\]\.?$/;
const LABELED_PLACEHOLDER_REGEX = /^[^:\n]{2,45}:\s*\[[^\]\n]+\]\.?$/;

const NON_FACT_SECTION_START_REGEX =
  /^\s*(?:enclosures?|संलग्नक|இணைப்புகள்|সংযুক্তি|జతపరిచినవి|सोबतची\s+कागदपत्रे|ಲಗತ್ತುಗಳು|അനുബന്ധങ്ങൾ|બિડાણ|ਨੱਥੀ\s+ਦਸਤਾਵੇਜ਼|ସଂଲଗ୍ନକ|সংলগ্ন|منسلکات|place|स्थान|date|दिनांक|yours\s+faithfully|भवदीय|भवदीया|தங்கள்\s+உண்மையுள்ள|বিনীত)\s*[:.,-]?/i;

const NUMBERED_POINT_REGEX = /^(\s*)(\d+|[०-९]+)\.\s+(.*)$/;

const STANDARD_RTI_REQUEST_REGEX =
  /\b(certified\s+cop(?:y|ies)|section\s+(?:6|7|19)\s*\(\d+\)|rti\s+act|name\s+and\s+designation\s+of\s+the\s+officer|action[\s-]*taken\s+(?:report|status)|current\s+status\s+notes|relevant\s+(?:orders|records|files)|inspection\s+of\s+records|free\s+of\s+cost|bpl|below\s+poverty\s+line)\b/i;

const PURE_REQUEST_POINT_REGEX =
  /^\s*(?:i\s+(?:hereby\s+|respectfully\s+|earnestly\s+|kindly\s+|humbly\s+)?request|kindly\s+(?:provide|furnish|verify|inspect|issue|restore|release|direct|register|take)|please\s+(?:provide|furnish|verify|inspect|issue|restore|release|direct|register|take))/i;

const PRIOR_ATTEMPT_CLAIM_REGEX =
  /\b(approach(?:ed|ing)?|visit(?:ed|ing)?|went\s+to|gone\s+to|met\s+(?:the\s+)?(?:dealer|official|officer|manager|staff|authorities|authority|bdo|sdm|collector|patwari|tehsildar|sarpanch)|contact(?:ed|ing)?\s+(?:the\s+)?(?:dealer|official|officer|office|bank|shop|authorities|department|customer\s+care)|repeated(?:ly)?\s+(?:visit|complaint|request|follow[\s-]*up|approach|representation|reminder)|several\s+times|multiple\s+times|many\s+times|earlier\s+(?:visit|complaint|application|representation|request)|prior\s+(?:visit|complaint|application|attempt|representation)|previous(?:ly)?\s+(?:visit|complain|appli|submitt|approach)|despite\s+(?:repeated|multiple|several|my|our|earlier|prior)|no\s+corrective\s+action\s+has\s+been\s+taken|no\s+action\s+has\s+been\s+taken|no\s+response\s+has\s+been\s+received|no\s+satisfactory\s+(?:reply|response|action)|dealer\s+and\s+concerned\s+officials|fair\s+price\s+shop\s+dealer\s+and|assured\s+me|turned\s+me\s+away|made\s+several\s+rounds|running\s+from\s+pillar\s+to\s+post)\b|संपर्क\s*किया|मुलाकात\s*की|बार[\s-]*बार\s*(?:शिकायत|चक्कर|अनुरोध|संपर्क)|कई\s*बार\s*(?:गया|गई|शिकायत|संपर्क|कहा)|कोई\s*(?:सुधारात्मक\s*)?कार्रवाई\s*नहीं|कोई\s*जवाब\s*नहीं\s*मिला|कोटेदार\s*(?:तथा|एवं|और)\s*संबंधित\s*अधिकारियों|पहले\s*भी\s*(?:शिकायत|आवेदन)/i;

const PRIOR_ATTEMPT_USER_EVIDENCE_REGEX =
  /\b(visit|visited|visiting|went\s+to|gone\s+to|approach|approached|approaching|met\s+(?:the\s+)?(?:dealer|official|officer|manager|bank|office|bdo|sdm|collector|patwari|sarpanch|tehsildar)|spoke\s+to|talked\s+to|asked\s+(?:the\s+)?(?:dealer|shopkeeper|officer|official|manager|bank|office|shop)|complain(?:ed|t\s+earlier|t\s+before|t\s+already)|already\s+(?:applied|submitted|complained|filed|gave|visited|asked|informed|reported)|earlier\s+(?:application|complaint|visit|request|letter)|previous(?:ly)?\s+(?:applied|submitted|visited|complained|filed)|follow[\s-]*up|followed\s+up|reminder|multiple\s+times|several\s+times|many\s+times|twice|thrice|again\s+and\s+again|repeated(?:ly)?|told\s+me|assured|promised|turned\s+away|no\s+reply|no\s+response|no\s+action|30\s+days|thirty\s+days|customer\s+care|emailed|called\s+them)\b|गया\s*था|गई\s*थी|गए\s*थे|मिला\s*था|मिली\s*थी|संपर्क\s*किया|शिकायत\s*की|पहले\s*(?:भी|आवेदन|शिकायत|गया|गई)|बार[\s-]*बार|चक्कर|dafa|baar\s*baar|pehle\s*(?:bhi|gaya|gayi|shikayat|apply)|gaya\s*tha|gayi\s*thi|mila\s*tha|complaint\s*ki|போனேன்|சென்றேன்|கேட்டேன்|புகார்\s*கொடுத்தேன்|முன்பே|பலமுறை|ponaen|ponen|ketaen|ketten|pugaar|munbu|গেছি|অভিযোগ\s*করেছি|వెళ్ళాను|ఫిర్యాదు\s*చేశాను|गेलो\s*होतो|तक्रार\s*केली|ಹೋಗಿದ್ದೆ|ದೂರು\s*ನೀಡಿದ್ದೆ|പോയി|പരാതി\s*നൽകി|ગયો\s*હતો|ફરિયાદ\s*કરી|ਗਿਆ\s*ਸੀ|ਸ਼ਿਕਾਇਤ\s*ਕੀਤੀ|ଯାଇଥିଲି|গৈছিলোঁ|گیا\s*تھا|شکایت\s*کی/i;

const HARDSHIP_CLAIM_REGEX =
  /\b((?:severe|extreme|great|immense|undue|ongoing|serious|acute|grave)\s+(?:financial\s+|economic\s+|mental\s+)?(?:hardship|distress|difficulty|agony|suffering|inconvenience)|financial\s+hardship|mental\s+agony|causing\s+(?:severe|extreme|great|immense|undue|ongoing|much)?\s*(?:hardship|distress|suffering|difficulty|inconvenience)|unable\s+to\s+(?:feed|buy\s+(?:food|medicines)|meet\s+daily|afford|survive)|struggling\s+to\s+(?:survive|make\s+ends\s+meet|feed)|sole\s+source\s+of\s+(?:income|livelihood)|dependent\s+on\s+this\s+(?:pension|ration|income)\s+for\s+(?:daily|medicines|survival)|affecting\s+(?:my|our)\s+(?:livelihood|daily\s+living|family'?s\s+survival|children'?s\s+education))\b|आर्थिक\s*कठिनाई|गंभीर\s*(?:परेशानी|कठिनाई|संकट)|मानसिक\s*पीड़ा|गुजारा\s*करना\s*मुश्किल|दैनिक\s*जरूरतों/i;

const HARDSHIP_USER_EVIDENCE_REGEX =
  /\b(hardship|struggl|difficult|distress|suffer|suffering|agony|starv|hungry|hunger|poor|poverty|afford|borrow|debt|loan|breadwinner|livelihood|dependent|dependents|survive|survival|expense|expenses|medicine|medicines|treatment|school\s*fees|education|cannot\s+eat|can'?t\s+eat|no\s+money|no\s+income|helpless|trouble\s+feeding|very\s+hard|sole\s+source)\b|परेशानी|कठिनाई|कष्ट|दिक्कत|भूख|गरीब|कर्ज|उधार|दवा|इलाज|गुजारा|आर्थिक|தொல்லை|கஷ்டம்|பசி|மருந்து|கடன்|কষ্ট|অভাব|కష్టం|अडचण|ಕಷ್ಟ|ബുദ്ധിമുട്ട്|મુશ્કેલી|ਮੁਸ਼ਕਲ|ଅସୁବିଧା|অসুবিধা|پریشانی|مشکل/i;

const KYC_DOC_CLAIM_REGEX =
  /\b(completed\s+(?:my\s+|our\s+|all\s+)?(?:e-?)?kyc|submitted\s+(?:my\s+|our\s+|all\s+)?(?:required\s+|necessary\s+)?(?:documents|papers|forms|aadhaar|life\s+certificate|(?:e-?)?kyc)|despite\s+(?:full\s+)?(?:(?:e-?)?kyc|aadhaar|document|biometric)\s+(?:compliance|submission|verification|seeding|linking)|life\s+certificate\s+(?:was|has\s+been)\s+submitted|aadhaar\s+(?:was|has\s+been)\s+(?:linked|seeded|verified)|biometric\s+verification\s+(?:was|has\s+been)\s+completed)\b|केवाईसी\s*(?:पूरा|पूर्ण|जमा)|आधार\s*(?:लिंक|जमा|सत्यापन)\s*कर|जीवन\s*प्रमाण\s*पत्र\s*जमा/i;

const KYC_DOC_USER_EVIDENCE_REGEX =
  /\b(kyc|e-?kyc|aadhaar|aadhar|biometric|thumbprint|fingerprint|life\s*certificate|jeevan\s*pramaan|submitted\s+(?:documents|form|papers|application|receipt|proof)|verification\s+(?:done|completed)|verified|seeded|linked)\b|केवाईसी|आधार|जीवन\s*प्रमाण|कागज़|दस्तावेज़|आवेदन\s*जमा|सत्यापन/i;

const MONETARY_AMOUNT_REGEX =
  /(?:(?:Rs\.?|INR|₹)\s*([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*(?:rupees|rs\.?|रुपये|रुपए))/gi;

const EXPLICIT_DATE_REGEX =
  /\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}(?:st|nd|rd|th)?\s+(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\s+\d{4}|(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2},?\s+\d{4})\b/gi;

const MONTH_CANONICAL_MAP = new Map([
  ['january', 'january'],
  ['jan', 'january'],
  ['जनवरी', 'january'],
  ['february', 'february'],
  ['feb', 'february'],
  ['फरवरी', 'february'],
  ['march', 'march'],
  ['mar', 'march'],
  ['मार्च', 'march'],
  ['april', 'april'],
  ['apr', 'april'],
  ['अप्रैल', 'april'],
  ['may', 'may'],
  ['मई', 'may'],
  ['june', 'june'],
  ['jun', 'june'],
  ['जून', 'june'],
  ['july', 'july'],
  ['jul', 'july'],
  ['जुलाई', 'july'],
  ['august', 'august'],
  ['aug', 'august'],
  ['अगस्त', 'august'],
  ['september', 'september'],
  ['sep', 'september'],
  ['sept', 'september'],
  ['सितंबर', 'september'],
  ['सितम्बर', 'september'],
  ['october', 'october'],
  ['oct', 'october'],
  ['अक्टूबर', 'october'],
  ['november', 'november'],
  ['nov', 'november'],
  ['नवंबर', 'november'],
  ['नवम्बर', 'november'],
  ['december', 'december'],
  ['dec', 'december'],
  ['दिसंबर', 'december'],
  ['दिसम्बर', 'december'],
]);

const MONTH_TOKEN_REGEX =
  /\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\b|जनवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|सितम्बर|अक्टूबर|नवंबर|नवम्बर|दिसंबर|दिसम्बर/gi;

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
  /,?\s*(?:which\s+is\s+|thereby\s+)?(?:causing|resulting\s+in|leading\s+to)\s+(?:severe|extreme|great|immense|undue|ongoing|serious|acute)?\s*(?:financial\s+|economic\s+|mental\s+)?(?:hardship|distress|difficulty|agony|suffering|inconvenience)(?:\s+to\s+(?:me|us|my\s+family|our\s+family|my\s+household|our\s+household|local\s+residents))?/i;

const TRAILING_UNSUPPORTED_FOLLOWUP_CLAUSE_REGEX =
  /,?\s*despite\s+(?:repeated|multiple|several|numerous|earlier|prior)\s+(?:visits?|complaints?|follow[\s-]*ups?|requests?|reminders?|attempts?|representations?)(?:\s+to\s+[^.,;]+)?/i;

function isDevanagariDominant(text) {
  const devMatches = text.match(/[\u0900-\u097F]/g) || [];
  const latinMatches = text.match(/[A-Za-z]/g) || [];
  return devMatches.length > latinMatches.length;
}

function getPlaceholder(kind, hindi) {
  if (hindi) {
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
      default:
        return '[कोई अन्य आवश्यक विवरण यहाँ लिखें, यदि हो]';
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
  // Preserve abbreviations like Rs., No., Dr., Mr., Mrs., Smt., Shri., St.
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

function findUnsupportedClaimKind(text, evidence) {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (PLACEHOLDER_ONLY_REGEX.test(trimmed) || LABELED_PLACEHOLDER_REGEX.test(trimmed)) {
    return null;
  }
  if (evidence.docType === 'rti_application' && STANDARD_RTI_REQUEST_REGEX.test(trimmed)) {
    return null;
  }
  if (PURE_REQUEST_POINT_REGEX.test(trimmed)) {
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

  // 3. KYC / document submission / verification compliance not mentioned by the user
  if (KYC_DOC_CLAIM_REGEX.test(trimmed) && !evidence.hasKycDoc) {
    return 'kyc_doc';
  }

  // 4. Specific monetary amounts not mentioned by the user (allow statutory RTI Rs. 10)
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

  // 5. Explicit calendar dates (e.g. "15 January 2025" or "12/03/2025") not in user corpus or todayDate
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

  // 6. Specific "since/from/in <Month>" claims where the month was never mentioned by the user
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

function stripUnsupportedInlineClauses(text, evidence) {
  let cleaned = text;
  if (!evidence.hasHardship && TRAILING_UNSUPPORTED_HARDSHIP_CLAUSE_REGEX.test(cleaned)) {
    cleaned = cleaned.replace(TRAILING_UNSUPPORTED_HARDSHIP_CLAUSE_REGEX, '');
  }
  if (!evidence.hasPriorAttempt && TRAILING_UNSUPPORTED_FOLLOWUP_CLAUSE_REGEX.test(cleaned)) {
    cleaned = cleaned.replace(TRAILING_UNSUPPORTED_FOLLOWUP_CLAUSE_REGEX, '');
  }
  cleaned = cleaned
    .replace(/\s+,/g, ',')
    .replace(/\s+\./g, '.')
    .replace(/,\s*\./g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (cleaned && !/[.!?।\]]$/.test(cleaned)) {
    cleaned = `${cleaned}.`;
  }
  return cleaned;
}

/**
 * Checks every numbered point in the petition body against collected fields and
 * user messages. Replaces unsupported claims with clear [bracketed placeholders].
 */
export function enforceLetterGrounding(letter, context = {}) {
  if (typeof letter !== 'string' || !letter.trim()) {
    return { letter: letter || '', replacedPoints: [] };
  }

  const fields = Array.isArray(context.fields) ? context.fields : [];
  const userMessages = Array.isArray(context.userMessages) ? context.userMessages : [];
  const docType = typeof context.docType === 'string' ? context.docType : '';
  const todayDate = typeof context.todayDate === 'string' ? context.todayDate : '';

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
  // If we have zero user evidence at all, do not blindly wipe the letter
  if (!corpus.trim()) {
    return { letter, replacedPoints: [] };
  }

  const evidence = {
    docType,
    corpus,
    hasPriorAttempt: priorAttemptFieldFilled || PRIOR_ATTEMPT_USER_EVIDENCE_REGEX.test(corpus),
    hasHardship: HARDSHIP_USER_EVIDENCE_REGEX.test(corpus),
    hasKycDoc: KYC_DOC_USER_EVIDENCE_REGEX.test(corpus),
    numbers: extractNumbersSet(`${corpus}\n${todayDate}`),
    months: extractMonthsSet(`${corpus}\n${todayDate}`),
  };

  const hindi = isDevanagariDominant(letter);
  const lines = letter.split('\n');
  const outLines = [];
  const replacedPoints = [];
  let inNonFactSection = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    if (NON_FACT_SECTION_START_REGEX.test(line)) {
      inNonFactSection = true;
    }

    if (inNonFactSection) {
      outLines.push(line);
      continue;
    }

    const match = line.match(NUMBERED_POINT_REGEX);
    if (!match) {
      outLines.push(line);
      continue;
    }

    const [, indent, pointNum, rawContent] = match;
    const content = rawContent.trim();

    // Preserve an optional leading label like "Prior attempts: ..."
    const labelMatch = content.match(/^([A-Za-z\u0900-\u097F\s/()-]{2,35}):\s+(.+)$/);
    const labelPrefix = labelMatch ? `${labelMatch[1]}: ` : '';
    const bodyText = labelMatch ? labelMatch[2].trim() : content;

    // First check sentence-by-sentence so a supported fact + tacked-on unsupported sentence
    // preserves the user's true fact while replacing the unsupported sentence with a placeholder.
    const sentences = splitIntoSentences(bodyText);
    if (sentences.length > 1) {
      let modified = false;
      const keptSentences = [];
      let replacedKind = null;

      for (const sentence of sentences) {
        const inlineCleaned = stripUnsupportedInlineClauses(sentence, evidence);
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

      if (modified) {
        const replacementBody =
          keptSentences.length > 0
            ? keptSentences.join(' ')
            : getPlaceholder(replacedKind || 'general', hindi);
        const replacementLine = `${indent}${pointNum}. ${labelPrefix}${replacementBody}`;
        replacedPoints.push({
          number: pointNum,
          original: content,
          replacement: `${labelPrefix}${replacementBody}`,
          reason: replacedKind || 'unsupported_clause',
        });
        outLines.push(replacementLine);
        continue;
      }

      outLines.push(line);
      continue;
    }

    // Single-sentence numbered point
    const inlineCleaned = stripUnsupportedInlineClauses(bodyText, evidence);
    const unsupportedKind = findUnsupportedClaimKind(inlineCleaned, evidence);

    if (unsupportedKind) {
      const placeholder = getPlaceholder(unsupportedKind, hindi);
      const replacementLine = `${indent}${pointNum}. ${labelPrefix}${placeholder}`;
      replacedPoints.push({
        number: pointNum,
        original: content,
        replacement: `${labelPrefix}${placeholder}`,
        reason: unsupportedKind,
      });
      outLines.push(replacementLine);
      continue;
    }

    if (inlineCleaned !== bodyText) {
      const replacementLine = `${indent}${pointNum}. ${labelPrefix}${inlineCleaned}`;
      replacedPoints.push({
        number: pointNum,
        original: content,
        replacement: `${labelPrefix}${inlineCleaned}`,
        reason: 'unsupported_clause',
      });
      outLines.push(replacementLine);
      continue;
    }

    outLines.push(line);
  }

  return {
    letter: outLines.join('\n'),
    replacedPoints,
  };
}

export function groundLetterToUserFacts(letter, context = {}) {
  return enforceLetterGrounding(letter, context).letter;
}
