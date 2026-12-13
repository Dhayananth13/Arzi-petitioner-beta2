/**
 * Speech Preparation & Paragraph Chunking for Natural Gemini TTS.
 *
 * Pure, deterministic module — ONLY transforms text sent to TTS audio;
 * NEVER mutates the displayed or downloadable letter itself.
 */

import { LanguageCode } from '../types';

export const DEFAULT_MAX_TTS_CHUNK_CHARS = 400;

export const AUDIO_UNAVAILABLE_NOTICE =
  'Audio not available for this language on this device. Showing the plain summary instead.';

export interface LetterParagraph {
  /** 0-based index of this paragraph in the letter. */
  index: number;
  /** Exact raw paragraph text (unchanged from the letter). */
  text: string;
  /** Start character offset in the original letter string. */
  start: number;
  /** End character offset in the original letter string. */
  end: number;
}

export interface SpeechChunk {
  /** 0-based sequential playback index. */
  index: number;
  /** Which paragraph in the letter this chunk corresponds to (for highlighting). */
  paragraphIndex: number;
  /** Speech-ready text (~<= 400 chars) to send to /api/tts. */
  text: string;
}

export interface PreparedLetterSpeech {
  paragraphs: LetterParagraph[];
  chunks: SpeechChunk[];
}

const ORDINAL_WORDS: Record<LanguageCode, readonly string[]> = {
  en: ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'],
  hi: ['पहला', 'दूसरा', 'तीसरा', 'चौथा', 'पाँचवाँ', 'छठा', 'सातवाँ', 'आठवाँ', 'नौवाँ', 'दसवाँ'],
  ta: ['முதலாவதாக', 'இரண்டாவதாக', 'மூன்றாவதாக', 'நான்காவதாக', 'ஐந்தாவதாக', 'ஆறாவதாக', 'ஏழாவதாக', 'எட்டாவதாக', 'ஒன்பதாவதாக', 'பத்தாவதாக'],
  kn: ['ಮೊದಲನೆಯದಾಗಿ', 'ಎರಡನೆಯದಾಗಿ', 'ಮೂರನೆಯದಾಗಿ', 'ನಾಲ್ಕನೆಯದಾಗಿ', 'ಐದನೆಯದಾಗಿ', 'ಆರನೆಯದಾಗಿ', 'ಏಳನೆಯದಾಗಿ', 'ಎಂಟನೆಯದಾಗಿ', 'ಒಂಬತ್ತನೆಯದಾಗಿ', 'ಹತ್ತನೆಯದಾಗಿ'],
  te: ['మొదటిది', 'రెండవది', 'మూడవది', 'నాలుగవది', 'ఐదవది', 'ఆరవది', 'ఏడవది', 'ఎనిమిదవది', 'తొమ్మిదవది', 'పదవది'],
  bn: ['প্রথমত', 'দ্বিতীয়ত', 'তৃতীয়ত', 'চতুর্থত', 'পঞ্চমত', 'ষষ্ঠত', 'সপ্তমত', 'অষ্টমত', 'নবমত', 'দশমত'],
  mr: ['पहिले', 'दुसरे', 'तिसरे', 'चौथे', 'पाचवे', 'सहावे', 'सातवे', 'आठवे', 'नववे', 'दहावे'],
  ml: ['ഒന്നാമതായി', 'രണ്ടാമതായി', 'മൂന്നാമതായി', 'നാലാമതായി', 'അഞ്ചാമതായി', 'ആറാമതായി', 'ഏഴാമതായി', 'എട്ടാമതായി', 'ഒൻപതാമതായി', 'പത്താമതായി'],
  gu: ['પ્રથમ', 'બીજું', 'ત્રીજું', 'ચોથું', 'પાંચમું', 'છઠ્ઠું', 'સાતમું', 'આઠમું', 'નવમું', 'દસમું'],
  pa: ['ਪਹਿਲਾ', 'ਦੂਜਾ', 'ਤੀਜਾ', 'ਚੌਥਾ', 'ਪੰਜਵਾਂ', 'ਛੇਵਾਂ', 'ਸੱਤਵਾਂ', 'ਅੱਠਵਾਂ', 'ਨੌਵਾਂ', 'ਦਸਵਾਂ'],
  or: ['ପ୍ରଥମତଃ', 'ଦ୍ୱିତୀୟତଃ', 'ତୃତୀୟତଃ', 'ଚତୁର୍ଥତଃ', 'ପଞ୍ଚମତଃ', 'ଷଷ୍ଠତଃ', 'ସପ୍ତମତଃ', 'ଅଷ୍ଟମତଃ', 'ନବମତଃ', 'ଦଶମତଃ'],
  as: ['প্ৰথমতে', 'দ্বিতীয়তে', 'তৃতীয়তে', 'চতুৰ্থতে', 'পঞ্চমতে', 'ষষ্ঠতে', 'সপ্তমতে', 'অষ্টমতে', 'নৱমতে', 'দশমতে'],
  ur: ['پہلا', 'دوسرا', 'تیسرا', 'چوتھا', 'پانچواں', 'چھٹا', 'ساتواں', 'آٹھواں', 'نواں', 'دسواں'],
};

const BLANK_PLACEHOLDER_SPOKEN: Record<LanguageCode, string> = {
  en: 'blank, to be filled',
  hi: 'खाली जगह, जिसे भरना है',
  ta: 'நிரப்ப வேண்டிய காலி இடம்',
  kn: 'ತುಂಬಬೇಕಾದ ಖಾಲಿ ಜಾಗ',
  te: 'నింపాల్సిన ఖాళీ స్థలం',
  bn: 'পূরণ করার জন্য খালি জায়গা',
  mr: 'भरण्यासाठी रिकामी जागा',
  ml: 'പൂരിപ്പിക്കേണ്ട ഒഴിഞ്ഞ സ്ഥലം',
  gu: 'ભરવા માટેની ખાલી જગ્યા',
  pa: 'ਭਰਨ ਲਈ ਖਾਲੀ ਥਾਂ',
  or: 'ପୂରଣ କରିବା ପାଇଁ ଖାଲି ସ୍ଥାନ',
  as: 'পূৰণ কৰিবলগীয়া খালী ঠাই',
  ur: 'بھرنے کے لیے خالی جگہ',
};

const INDIC_DIGIT_MAP: ReadonlyArray<[RegExp, string]> = [
  [/[०-९]/g, '०'],
  [/[০-৯]/g, '০'],
  [/[௦-௯]/g, '௦'],
  [/[౦-౯]/g, '౦'],
  [/[೦-೯]/g, '೦'],
  [/[൦-൯]/g, '൦'],
  [/[૦-૯]/g, '૦'],
  [/[੦-੯]/g, '੦'],
  [/[୦-୯]/g, '୦'],
  [/[۰-۹]/g, '۰'],
];

function normalizeIndicDigits(raw: string): string {
  let out = raw;
  for (const [regex, zeroChar] of INDIC_DIGIT_MAP) {
    const zeroCode = zeroChar.charCodeAt(0);
    out = out.replace(regex, (ch) => String(ch.charCodeAt(0) - zeroCode));
  }
  return out;
}

/**
 * Splits a letter into visual paragraphs (blank-line separated), preserving exact
 * start/end character offsets in the original letter string.
 */
export function splitLetterIntoParagraphs(letter: string): LetterParagraph[] {
  if (!letter || !letter.trim()) return [];
  const paragraphs: LetterParagraph[] = [];
  const separatorRegex = /\r?\n[ \t]*\r?\n+/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const pushSlice = (start: number, end: number) => {
    const raw = letter.slice(start, end);
    const trimmed = raw.trim();
    if (!trimmed) return;
    const leadOffset = raw.indexOf(trimmed);
    const actualStart = start + Math.max(0, leadOffset);
    const actualEnd = actualStart + trimmed.length;
    paragraphs.push({
      index: paragraphs.length,
      text: trimmed,
      start: actualStart,
      end: actualEnd,
    });
  };

  while ((match = separatorRegex.exec(letter)) !== null) {
    pushSlice(lastIndex, match.index);
    lastIndex = match.index + match[0].length;
  }
  pushSlice(lastIndex, letter.length);

  return paragraphs;
}

const SIGNATURE_LINE_REGEX =
  /^(?:\[\s*)?(?:signature(?:\s*\/\s*thumb\s*impression)?|thumb\s*impression|applicant'?s?\s*signature|sign(?:ature)?\s*of\s*(?:the\s*)?(?:applicant|petitioner)|हस्ताक्षर(?:\s*\/\s*अंगूठे\s*का\s*निशान)?|अंगूठे\s*का\s*निशान|கையொப்பம்(?:\s*\/\s*கைரேகை)?|கைரேகை|ಸಹಿ(?:\s*\/\s*ಹೆಬ್ಬೆಟ್ಟಿನ\s*ಗುರುತು)?|ಹೆಬ್ಬೆಟ್ಟಿನ\s*ಗುರುತು|సంతకం(?:\s*\/\s*వేలిముద్ర)?|వేలిముద్ర|স্বাক্ষর(?:\s*\/\s*টিপসই)?|টিপসই|स्वाक्षरी(?:\s*\/\s*अंगठ्याचा\s*ठसा)?|ഒപ്പ്(?:\s*\/\s*വിരലടയാളം)?|સહી(?:\s*\/\s*અંગૂઠાનું\s*નિશાન)?|ਦਸਤਖ਼ਤ(?:\s*\/\s*ਅੰਗੂਠੇ\s*ਦਾ\s*ਨਿਸ਼ਾਨ)?|ଦସ୍ତଖତ(?:\s*\/\s*ଟିପଚିହ୍ନ)?|চহী(?:\s*\/\s*টিপচহী)?|دستخط(?:\s*\/\s*انگوٹھے\s*کا\s*نشان)?)\s*(?:\])?\s*[:._-]*$/i;

const SIGNATURE_BRACKET_REGEX =
  /\[\s*(?:signature|thumb\s*impression|sign|हस्ताक्षर|अंगूठे|கையொப்பம்|கைரேகை|ಸಹಿ|ಹೆಬ್ಬೆಟ್ಟಿನ|సంతకం|স্বাক্ষর|स्वाक्षरी|ഒപ്പ്|સહી|ਦਸਤਖ਼ਤ|ଦସ୍ତଖତ|চহী|دستخط)[^\]\n]*\]/gi;

const ABBREVIATION_RULES: ReadonlyArray<[RegExp, string]> = [
  [/\bReg\.(?=\s|$|:)/gi, 'regarding'],
  [/\bRef\.(?=\s|$|:)/gi, 'reference'],
  [/\bSub\.(?=\s|$|:)/gi, 'Subject'],
  [/\bSub:(?=\s|$)/gi, 'Subject:'],
  [/\bTSO\b(?!\s*[-/]\s*\d)/g, 'Taluk Supply Officer'],
  [/\bDSO\b(?!\s*[-/]\s*\d)/g, 'District Supply Officer'],
  [/\bDSWO\b(?!\s*[-/]\s*\d)/g, 'District Social Welfare Officer'],
  [/\bDFSO\b(?!\s*[-/]\s*\d)/g, 'District Food and Civil Supplies Officer'],
  [/\bBDO\b(?!\s*[-/]\s*\d)/g, 'Block Development Officer'],
  [/\bSDM\b(?!\s*[-/]\s*\d)/g, 'Sub-Divisional Magistrate'],
  [/\bDM\b(?!\s*[-/]\s*\d)/g, 'District Magistrate'],
  [/\bPIO\b(?!\s*[-/]\s*\d)/g, 'Public Information Officer'],
  [/\bCPIO\b(?!\s*[-/]\s*\d)/g, 'Central Public Information Officer'],
  [/\bFAA\b(?!\s*[-/]\s*\d)/g, 'First Appellate Authority'],
  [/\bSHO\b(?!\s*[-/]\s*\d)/g, 'Station House Officer'],
  [/\bCMO\b(?!\s*[-/]\s*\d)/g, 'Chief Medical Officer'],
  [/\bVAO\b(?!\s*[-/]\s*\d)/g, 'Village Administrative Officer'],
  [/\bCSC\b(?!\s*[-/]\s*\d)/g, 'Common Service Centre'],
  [/\bFPS\b(?!\s*[-/]\s*\d)/g, 'Fair Price Shop'],
  [/\bNo\.(?=\s*\S|$)/gi, 'number'],
  [/\bNos\.(?=\s*\S|$)/gi, 'numbers'],
  [/\bDt\.(?=\s|$|:)/gi, 'Date'],
  [/\bS\/o\.?(?=\s)/gi, 'son of'],
  [/\bW\/o\.?(?=\s)/gi, 'wife of'],
  [/\bD\/o\.?(?=\s)/gi, 'daughter of'],
  [/\bC\/o\.?(?=\s)/gi, 'care of'],
  [/\bRs\.(?=\s*\d)/gi, 'Rupees'],
  [/₹\s*(?=\d)/g, 'Rupees '],
  [/\bDist\.(?=\s|$|,)/gi, 'District'],
  [/\bVill\.(?=\s|$|,)/gi, 'Village'],
  [/\bP\.O\.(?=\s|$|,)/gi, 'Post Office'],
  [/\bGovt\.(?=\s|$|,)/gi, 'Government'],
  [/\bDept\.(?=\s|$|,)/gi, 'Department'],
  [/\bu\/s\b/gi, 'under Section'],
  [/\bSec\.(?=\s*\d)/gi, 'Section'],
];

/**
 * Expands common Indian civic/official abbreviations into natural spoken words.
 */
export function expandAbbreviationsForSpeech(text: string): string {
  let out = text;
  for (const [pattern, replacement] of ABBREVIATION_RULES) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/**
 * Formats a digit run for slow, clear, character-by-character reading in small groups.
 * Examples:
 * - "33" -> "33"
 * - "0045812" -> "0 0 4 5, 8 1 2"
 * - "625001" -> "6 2 5, 0 0 1"
 * - "9876543210" -> "9 8 7 6, 5 4 3, 2 1 0"
 */
function formatDigitRunSlowly(digits: string): string {
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return digits.split('').join(' ');

  const groups: string[] = [];
  if (digits.length === 5) {
    groups.push(digits.slice(0, 2), digits.slice(2));
  } else if (digits.length === 6) {
    groups.push(digits.slice(0, 3), digits.slice(3));
  } else if (digits.length === 7) {
    groups.push(digits.slice(0, 4), digits.slice(4));
  } else if (digits.length === 8) {
    groups.push(digits.slice(0, 4), digits.slice(4));
  } else if (digits.length === 10) {
    groups.push(digits.slice(0, 4), digits.slice(4, 7), digits.slice(7));
  } else {
    for (let i = 0; i < digits.length; i += 4) {
      groups.push(digits.slice(i, i + 4));
    }
  }

  return groups.map((g) => g.split('').join(' ')).join(', ');
}

/**
 * Formats an alphanumeric ID or long numeric code for slow character-by-character speech.
 * Example: "TN-33-0045812" -> "T N, 33, 0 0 4 5, 8 1 2"
 */
export function formatIdTokenForSpeech(token: string): string {
  const parts = token
    .split(/[-/]+/)
    .flatMap((seg) => seg.match(/[A-Za-z]+|\d+/g) || [])
    .filter(Boolean);

  if (parts.length === 0) return token;

  return parts
    .map((part) => {
      if (/^[A-Za-z]+$/.test(part)) {
        return part.toUpperCase().split('').join(' ');
      }
      if (/^\d+$/.test(part)) {
        return formatDigitRunSlowly(part);
      }
      return part;
    })
    .join(', ');
}

// Alphanumeric IDs like TN-33-0045812, RC-884210, BH/45/009812, KA123456
const ALPHANUMERIC_ID_TOKEN_REGEX =
  /\b([A-Za-z]{1,4}(?:[-/][A-Za-z0-9]{1,10}){1,3}|[A-Za-z]{2,4}\d{4,12})\b/g;

// Standalone 5+ digit numbers (PIN codes, card/account/phone numbers), excluding dates like 13/12/2026
const LONG_DIGIT_TOKEN_REGEX = /(?<![/\d.-])\b(\d{5,16})\b(?![/\d.-])/g;

/**
 * Replaces ID numbers and long numeric codes with slowly spaced character groups.
 * Preserves dates (e.g. 13/12/2026) and 4-digit years (e.g. 2026).
 */
export function slowFormatIdsForSpeech(text: string): string {
  // First format structured alphanumeric IDs (skip common slash abbreviations like S/o, u/s, and dates)
  let out = text.replace(ALPHANUMERIC_ID_TOKEN_REGEX, (match) => {
    // Must contain at least one digit to be an ID (avoids "A/B", "S/o", "N/A")
    if (!/\d/.test(match)) return match;
    // Skip dates like 13/12/2026
    if (/^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(match)) return match;
    return formatIdTokenForSpeech(match);
  });

  // Then format standalone 5+ digit numbers (PIN codes, mobile numbers, account numbers)
  out = out.replace(LONG_DIGIT_TOKEN_REGEX, (match) => formatDigitRunSlowly(match));

  return out;
}

/**
 * Replaces leading numbered list items ("1.", "2.", "1)", "१.") with localized ordinals
 * ("First,", "Second,", "पहला,", "முதலாவதாக,", etc.).
 */
export function convertNumberedPointsToOrdinals(
  text: string,
  lang: LanguageCode
): string {
  const ordinals = ORDINAL_WORDS[lang] || ORDINAL_WORDS.en;
  return text
    .split('\n')
    .map((line) => {
      const m = line.match(/^(\s*)([0-9०-९০-৯௦-௯౦-౯೦-೯൦-൯૦-૯੦-੯୦-୯۰-۹]{1,2})[.)]\s+(.*)$/);
      if (!m) return line;
      const num = parseInt(normalizeIndicDigits(m[2]), 10);
      if (!Number.isFinite(num) || num < 1 || num > ordinals.length) {
        return line;
      }
      const word = ordinals[num - 1];
      return `${m[1]}${word}, ${m[3]}`;
    })
    .join('\n');
}

function normalizeForRepeatCheck(line: string): string {
  return line
    .toLowerCase()
    .replace(/[.,;:\-–—()[\]/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function looksLikeAddressDetailLine(line: string): boolean {
  return /\b(village|gram|gramam|ward|taluk|taluka|tehsil|block|district|zila|jila|post|p\.o\.|pin|pincode|state|tamil\s*nadu|karnataka|bihar|uttar\s*pradesh|maharashtra|kerala|gujarat|punjab|odisha|assam|telangana|andhra|west\s*bengal|madhya\s*pradesh|rajasthan)\b|(?:गांव|गाँव|वार्ड|तालुका|तहसील|ब्लॉक|जिला|पिन|கிராமம்|வட்டம்|மாவட்டம்|பின்|ಗ್ರಾಮ|ತಾಲೂಕು|ಜಿಲ್ಲೆ|ಪಿನ್)|\b[1-9]\d{5}\b/i.test(
    line
  );
}

/**
 * Splits a single prepared paragraph into <= maxChars speech chunks along
 * natural sentence boundaries (full stop, danda, question/exclamation mark, newline, comma).
 */
export function splitTextIntoSpeechChunks(
  text: string,
  maxChars = DEFAULT_MAX_TTS_CHUNK_CHARS
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const chunks: string[] = [];
  let remaining = clean;

  while (remaining.length > maxChars) {
    const windowStr = remaining.slice(0, maxChars);

    // 1. Prefer sentence boundary near the end of the window
    let splitAt = -1;
    const sentenceMatches = [...windowStr.matchAll(/[.!?।॥؟]\s+/g)];
    if (sentenceMatches.length > 0) {
      const last = sentenceMatches[sentenceMatches.length - 1];
      if (typeof last.index === 'number' && last.index >= Math.floor(maxChars * 0.35)) {
        splitAt = last.index + last[0].length;
      }
    }

    // 2. Fall back to clause boundary (comma, semicolon, colon)
    if (splitAt === -1) {
      const clauseMatches = [...windowStr.matchAll(/[,;:،]\s+/g)];
      if (clauseMatches.length > 0) {
        const last = clauseMatches[clauseMatches.length - 1];
        if (typeof last.index === 'number' && last.index >= Math.floor(maxChars * 0.45)) {
          splitAt = last.index + last[0].length;
        }
      }
    }

    // 3. Fall back to last whitespace
    if (splitAt === -1) {
      const lastSpace = windowStr.lastIndexOf(' ');
      splitAt = lastSpace > Math.floor(maxChars * 0.3) ? lastSpace + 1 : maxChars;
    }

    const piece = remaining.slice(0, splitAt).trim();
    if (piece) chunks.push(piece);
    remaining = remaining.slice(splitAt).trim();
  }

  if (remaining) {
    chunks.push(remaining);
  }

  return chunks;
}

/**
 * Prepares a general text snippet (e.g. Where to submit guide, summary, officer reply)
 * for natural speech without dropping paragraphs.
 */
export function prepareTextForSpeech(text: string, lang: LanguageCode): string {
  if (!text || !text.trim()) return '';
  let prepared = text.replace(SIGNATURE_BRACKET_REGEX, '');
  prepared = convertNumberedPointsToOrdinals(prepared, lang);
  prepared = expandAbbreviationsForSpeech(prepared);
  prepared = slowFormatIdsForSpeech(prepared);
  let mentionedBlank = false;
  prepared = prepared.replace(/\[[^\]\n]+\]/g, () => {
    if (!mentionedBlank) {
      mentionedBlank = true;
      return BLANK_PLACEHOLDER_SPOKEN[lang] || BLANK_PLACEHOLDER_SPOKEN.en;
    }
    return '';
  });
  return prepared
    .replace(/\s*,\s*,+/g, ', ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Prepares a full formal letter for natural paragraph-by-paragraph Gemini TTS:
 * - Never modifies the original letter string.
 * - Skips "Signature / Thumb impression" lines and repeated address blocks.
 * - Says "blank, to be filled" (localized) at most ONCE for bracketed placeholders.
 * - Converts "1.", "2." into localized ordinals ("First", "Second", ...).
 * - Expands abbreviations ("Reg.", "TSO", "No.", etc.).
 * - Formats ID numbers slowly character-by-character in small groups.
 * - Splits by paragraph into chunks of max ~400 chars mapped back to paragraph indices.
 */
export function prepareLetterForSpeech(
  letter: string,
  lang: LanguageCode,
  maxChunkChars = DEFAULT_MAX_TTS_CHUNK_CHARS
): PreparedLetterSpeech {
  const paragraphs = splitLetterIntoParagraphs(letter);
  if (paragraphs.length === 0) {
    return { paragraphs: [], chunks: [] };
  }

  const chunks: SpeechChunk[] = [];
  const seenAddressLines = new Set<string>();
  const seenAddressSegments = new Set<string>();
  const seenBlocks = new Set<string>();
  let mentionedBlankPlaceholder = false;

  const extractAddressSegments = (line: string): string[] => {
    const segs = line
      .split(/[,;\n]+/)
      .map((s) => normalizeForRepeatCheck(s))
      .filter((s) => s.length >= 4);
    const pinMatch = line.match(/\b([1-9]\d{5})\b/);
    if (pinMatch) segs.push(pinMatch[1]);
    return Array.from(new Set(segs));
  };

  for (const para of paragraphs) {
    const normalizedBlock = normalizeForRepeatCheck(para.text);
    // Skip exact duplicate address/header blocks
    if (
      normalizedBlock.length >= 16 &&
      seenBlocks.has(normalizedBlock) &&
      looksLikeAddressDetailLine(para.text)
    ) {
      continue;
    }

    const keptLines: string[] = [];
    const rawLines = para.text.split(/\r?\n/);

    for (const rawLine of rawLines) {
      const trimmedLine = rawLine.trim();
      if (!trimmedLine) continue;

      // Skip Signature / Thumb impression lines
      if (SIGNATURE_LINE_REGEX.test(trimmedLine)) {
        continue;
      }

      // Skip repeated address detail lines (e.g., closing block repeating address/district/PIN already read)
      const normLine = normalizeForRepeatCheck(trimmedLine);
      const isAddrLine =
        normLine.length >= 8 && looksLikeAddressDetailLine(trimmedLine);
      if (isAddrLine) {
        const segments = extractAddressSegments(trimmedLine);
        const repeatedSegCount = segments.filter((seg) =>
          seenAddressSegments.has(seg)
        ).length;
        if (
          seenAddressLines.has(normLine) ||
          repeatedSegCount >= 2 ||
          (segments.length === 1 && repeatedSegCount === 1)
        ) {
          continue;
        }
        seenAddressLines.add(normLine);
        for (const seg of segments) {
          seenAddressSegments.add(seg);
        }
      }

      keptLines.push(trimmedLine);
    }

    if (normalizedBlock.length >= 16 && looksLikeAddressDetailLine(para.text)) {
      seenBlocks.add(normalizedBlock);
    }

    if (keptLines.length === 0) continue;

    let spokenPara = keptLines.join('\n');

    // Strip any inline signature bracket placeholders completely
    spokenPara = spokenPara.replace(SIGNATURE_BRACKET_REGEX, '');

    // Replace remaining bracketed placeholders with "blank, to be filled" AT MOST ONCE
    spokenPara = spokenPara.replace(/\[[^\]\n]+\]/g, () => {
      if (!mentionedBlankPlaceholder) {
        mentionedBlankPlaceholder = true;
        return BLANK_PLACEHOLDER_SPOKEN[lang] || BLANK_PLACEHOLDER_SPOKEN.en;
      }
      return '';
    });

    // Numbered points ("1.", "2.") -> localized ordinals ("First,", "Second,")
    spokenPara = convertNumberedPointsToOrdinals(spokenPara, lang);

    // Expand abbreviations ("Reg." -> "regarding", "TSO" -> "Taluk Supply Officer", "No." -> "number")
    spokenPara = expandAbbreviationsForSpeech(spokenPara);

    // Format ID numbers & long numeric codes slowly character-by-character in small groups
    spokenPara = slowFormatIdsForSpeech(spokenPara);

    // Clean punctuation/spacing artifacts after skipped placeholders
    spokenPara = spokenPara
      .replace(/\n+/g, ', ')
      .replace(/\s*,\s*,+/g, ', ')
      .replace(/^[,\s:;.-]+/, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

    if (!spokenPara) continue;

    const subChunks = splitTextIntoSpeechChunks(spokenPara, maxChunkChars);
    for (const sub of subChunks) {
      chunks.push({
        index: chunks.length,
        paragraphIndex: para.index,
        text: sub,
      });
    }
  }

  return { paragraphs, chunks };
}

export interface ReaderUiLabels {
  readSummary: string;
  readFullLetter: string;
  readingParagraph: (current: number, total: number) => string;
  readingSummary: string;
  preparingVoice: string;
  play: string;
  pause: string;
  stop: string;
  plainSummaryTitle: string;
}

const READER_UI_LABELS: Record<LanguageCode, ReaderUiLabels> = {
  en: {
    readSummary: 'Read summary',
    readFullLetter: 'Read full letter',
    readingParagraph: (c, t) => `Reading paragraph ${c} of ${t}`,
    readingSummary: 'Reading plain summary',
    preparingVoice: 'Preparing natural voice…',
    play: 'Play',
    pause: 'Pause',
    stop: 'Stop',
    plainSummaryTitle: 'Plain summary',
  },
  hi: {
    readSummary: 'सारांश सुनें',
    readFullLetter: 'पूरा पत्र सुनें',
    readingParagraph: (c, t) => `अनुच्छेद ${c} / ${t} पढ़ा जा रहा है`,
    readingSummary: 'सरल सारांश पढ़ा जा रहा है',
    preparingVoice: 'आवाज़ तैयार हो रही है…',
    play: 'चलाएं',
    pause: 'रोकें',
    stop: 'बंद करें',
    plainSummaryTitle: 'सरल सारांश',
  },
  ta: {
    readSummary: 'சுருக்கத்தைக் கேளுங்கள்',
    readFullLetter: 'முழு கடிதத்தையும் கேளுங்கள்',
    readingParagraph: (c, t) => `பத்தி ${c} / ${t} படிக்கப்படுகிறது`,
    readingSummary: 'எளிய சுருக்கம் படிக்கப்படுகிறது',
    preparingVoice: 'குரல் தயாராகிறது…',
    play: 'இயக்கு',
    pause: 'இடைநிறுத்து',
    stop: 'நிறுத்து',
    plainSummaryTitle: 'எளிய சுருக்கம்',
  },
  kn: {
    readSummary: 'ಸಾರಾಂಶ ಕೇಳಿ',
    readFullLetter: 'ಪೂರ್ಣ ಪತ್ರ ಕೇಳಿ',
    readingParagraph: (c, t) => `ಪ್ಯಾರಾ ${c} / ${t} ಓದಲಾಗುತ್ತಿದೆ`,
    readingSummary: 'ಸರಳ ಸಾರಾಂಶ ಓದಲಾಗುತ್ತಿದೆ',
    preparingVoice: 'ಧ್ವನಿ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…',
    play: 'ಪ್ಲೇ',
    pause: 'ವಿರಾಮ',
    stop: 'ನಿಲ್ಲಿಸಿ',
    plainSummaryTitle: 'ಸರಳ ಸಾರಾಂಶ',
  },
  te: {
    readSummary: 'సారాంశం వినండి',
    readFullLetter: 'పూర్తి లేఖ వినండి',
    readingParagraph: (c, t) => `పేరా ${c} / ${t} చదువుతోంది`,
    readingSummary: 'సరళమైన సారాంశం చదువుతోంది',
    preparingVoice: 'వాయిస్ సిద్ధమవుతోంది…',
    play: 'ప్లే',
    pause: 'పాజ్',
    stop: 'ఆపండి',
    plainSummaryTitle: 'సరళమైన సారాంశం',
  },
  bn: {
    readSummary: 'সারাংশ শুনুন',
    readFullLetter: 'সম্পূর্ণ চিঠি শুনুন',
    readingParagraph: (c, t) => `অনুচ্ছেদ ${c} / ${t} পড়া হচ্ছে`,
    readingSummary: 'সহজ সারাংশ পড়া হচ্ছে',
    preparingVoice: 'কণ্ঠস্বর প্রস্তুত হচ্ছে…',
    play: 'চালান',
    pause: 'বিরতি',
    stop: 'বন্ধ করুন',
    plainSummaryTitle: 'সহজ সারাংশ',
  },
  mr: {
    readSummary: 'सारांश ऐका',
    readFullLetter: 'संपूर्ण पत्र ऐका',
    readingParagraph: (c, t) => `परिच्छेद ${c} / ${t} वाचत आहे`,
    readingSummary: 'सोपा सारांश वाचत आहे',
    preparingVoice: 'आवाज तयार होत आहे…',
    play: 'सुरू करा',
    pause: 'थांबवा',
    stop: 'बंद करा',
    plainSummaryTitle: 'सोपा सारांश',
  },
  ml: {
    readSummary: 'സംഗ്രഹം കേൾക്കുക',
    readFullLetter: 'പൂർണ്ണ കത്ത് കേൾക്കുക',
    readingParagraph: (c, t) => `ഖണ്ഡിക ${c} / ${t} വായിക്കുന്നു`,
    readingSummary: 'ലളിതമായ സംഗ്രഹം വായിക്കുന്നു',
    preparingVoice: 'ശബ്ദം തയ്യാറാക്കുന്നു…',
    play: 'പ്ലേ',
    pause: 'താൽക്കാലികമായി നിർത്തുക',
    stop: 'നിർത്തുക',
    plainSummaryTitle: 'ലളിതമായ സംഗ്രഹം',
  },
  gu: {
    readSummary: 'સારાંશ સાંભળો',
    readFullLetter: 'પૂરો પત્ર સાંભળો',
    readingParagraph: (c, t) => `ફકરો ${c} / ${t} વાંચવામાં આવી રહ્યો છે`,
    readingSummary: 'સરળ સારાંશ વાંચવામાં આવી રહ્યો છે',
    preparingVoice: 'અવાજ તૈયાર થઈ રહ્યો છે…',
    play: 'ચલાવો',
    pause: 'થોભાવો',
    stop: 'બંધ કરો',
    plainSummaryTitle: 'સરળ સારાંશ',
  },
  pa: {
    readSummary: 'ਸਾਰ ਸੁਣੋ',
    readFullLetter: 'ਪੂਰਾ ਪੱਤਰ ਸੁਣੋ',
    readingParagraph: (c, t) => `ਪੈਰਾ ${c} / ${t} ਪੜ੍ਹਿਆ ਜਾ ਰਿਹਾ ਹੈ`,
    readingSummary: 'ਸਧਾਰਨ ਸਾਰ ਪੜ੍ਹਿਆ ਜਾ ਰਿਹਾ ਹੈ',
    preparingVoice: 'ਆਵਾਜ਼ ਤਿਆਰ ਹੋ ਰਹੀ ਹੈ…',
    play: 'ਚਲਾਓ',
    pause: 'ਰੋਕੋ',
    stop: 'ਬੰਦ ਕਰੋ',
    plainSummaryTitle: 'ਸਧਾਰਨ ਸਾਰ',
  },
  or: {
    readSummary: 'ସାରାଂଶ ଶୁଣନ୍ତୁ',
    readFullLetter: 'ସମ୍ପୂର୍ଣ୍ଣ ଚିଠି ଶୁଣନ୍ତୁ',
    readingParagraph: (c, t) => `ଅନୁଚ୍ଛେଦ ${c} / ${t} ପଢ଼ାଯାଉଛି`,
    readingSummary: 'ସରଳ ସାରାଂଶ ପଢ଼ାଯାଉଛି',
    preparingVoice: 'ସ୍ୱର ପ୍ରସ୍ତୁତ ହେଉଛି…',
    play: 'ଚଲାନ୍ତୁ',
    pause: 'ବିରତି',
    stop: 'ବନ୍ଦ କରନ୍ତୁ',
    plainSummaryTitle: 'ସରଳ ସାରାଂଶ',
  },
  as: {
    readSummary: 'সাৰাংশ শুনক',
    readFullLetter: 'সম্পূৰ্ণ চিঠি শুনক',
    readingParagraph: (c, t) => `অনুচ্ছেদ ${c} / ${t} পঢ়া হৈছে`,
    readingSummary: 'সৰল সাৰাংশ পঢ়া হৈছে',
    preparingVoice: 'কণ্ঠস্বৰ সাজু হৈছে…',
    play: 'চলাওক',
    pause: 'বিৰতি',
    stop: 'বন্ধ কৰক',
    plainSummaryTitle: 'সৰল সাৰাংশ',
  },
  ur: {
    readSummary: 'خلاصہ سنیں',
    readFullLetter: 'پورا خط سنیں',
    readingParagraph: (c, t) => `پیراگراف ${c} از ${t} پڑھا جا رہا ہے`,
    readingSummary: 'آسان خلاصہ پڑھا جا رہا ہے',
    preparingVoice: 'آواز تیار کی جا رہی ہے…',
    play: 'چلائیں',
    pause: 'روکیں',
    stop: 'بند کریں',
    plainSummaryTitle: 'آسان خلاصہ',
  },
};

export function getReaderUiLabels(lang: LanguageCode): ReaderUiLabels {
  return READER_UI_LABELS[lang] || READER_UI_LABELS.en;
}

