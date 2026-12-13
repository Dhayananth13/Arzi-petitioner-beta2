import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SYSTEM_NOTO_DIRS = [
  '/usr/share/fonts/truetype/noto',
  '/usr/share/fonts/opentype/noto',
  '/usr/share/fonts/noto',
  '/usr/local/share/fonts/noto',
];

const BUNDLED_NOTO_DIRS = Array.from(
  new Set([
    path.resolve(__dirname, '../../fonts'),
    path.resolve(process.cwd(), 'fonts'),
  ])
);

const RESOLVED_FONT_PATH_CACHE = new Map();
const FONT_BUFFER_CACHE = new Map();

const SCRIPT_FONT_FILES = {
  latin: {
    regular: ['NotoSans-Regular.ttf'],
    bold: ['NotoSans-Bold.ttf', 'NotoSans-Regular.ttf'],
    familyName: 'NotoSans',
  },
  devanagari: {
    regular: ['NotoSansDevanagari-Regular.ttf'],
    bold: ['NotoSansDevanagari-Bold.ttf', 'NotoSansDevanagari-Regular.ttf'],
    familyName: 'NotoSansDevanagari',
  },
  tamil: {
    regular: ['NotoSansTamil-Regular.ttf'],
    bold: ['NotoSansTamil-Bold.ttf', 'NotoSansTamil-Regular.ttf'],
    familyName: 'NotoSansTamil',
  },
  kannada: {
    regular: ['NotoSansKannada-Regular.ttf'],
    bold: ['NotoSansKannada-Bold.ttf', 'NotoSansKannada-Regular.ttf'],
    familyName: 'NotoSansKannada',
  },
  telugu: {
    regular: ['NotoSansTelugu-Regular.ttf'],
    bold: ['NotoSansTelugu-Bold.ttf', 'NotoSansTelugu-Regular.ttf'],
    familyName: 'NotoSansTelugu',
  },
  bengali: {
    regular: ['NotoSansBengali-Regular.ttf'],
    bold: ['NotoSansBengali-Bold.ttf', 'NotoSansBengali-Regular.ttf'],
    familyName: 'NotoSansBengali',
  },
  malayalam: {
    regular: ['NotoSansMalayalam-Regular.ttf'],
    bold: ['NotoSansMalayalam-Bold.ttf', 'NotoSansMalayalam-Regular.ttf'],
    familyName: 'NotoSansMalayalam',
  },
  gujarati: {
    regular: ['NotoSansGujarati-Regular.ttf'],
    bold: ['NotoSansGujarati-Bold.ttf', 'NotoSansGujarati-Regular.ttf'],
    familyName: 'NotoSansGujarati',
  },
  gurmukhi: {
    regular: ['NotoSansGurmukhi-Regular.ttf'],
    bold: ['NotoSansGurmukhi-Bold.ttf', 'NotoSansGurmukhi-Regular.ttf'],
    familyName: 'NotoSansGurmukhi',
  },
  oriya: {
    regular: ['NotoSansOriya-Regular.ttf'],
    bold: ['NotoSansOriya-Bold.ttf', 'NotoSansOriya-Regular.ttf'],
    familyName: 'NotoSansOriya',
  },
  arabic: {
    regular: ['NotoSansArabic-Regular.ttf', 'NotoNaskhArabic-Regular.ttf', 'NotoNastaliqUrdu-Regular.ttf'],
    bold: ['NotoSansArabic-Bold.ttf', 'NotoNaskhArabic-Bold.ttf', 'NotoSansArabic-Regular.ttf'],
    familyName: 'NotoSansArabic',
  },
};

const LANG_TO_SCRIPT = {
  en: 'latin',
  hi: 'devanagari',
  mr: 'devanagari',
  ta: 'tamil',
  kn: 'kannada',
  te: 'telugu',
  bn: 'bengali',
  as: 'bengali',
  ml: 'malayalam',
  gu: 'gujarati',
  pa: 'gurmukhi',
  or: 'oriya',
  ur: 'arabic',
};

const SCRIPT_CODEPOINT_RANGES = [
  { script: 'arabic', regex: /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/ },
  { script: 'devanagari', regex: /[\u0900-\u097F\uA8E0-\uA8FF]/ },
  { script: 'bengali', regex: /[\u0980-\u09FF]/ },
  { script: 'gurmukhi', regex: /[\u0A00-\u0A7F]/ },
  { script: 'gujarati', regex: /[\u0A80-\u0AFF]/ },
  { script: 'oriya', regex: /[\u0B00-\u0B7F]/ },
  { script: 'tamil', regex: /[\u0B80-\u0BFF]/ },
  { script: 'telugu', regex: /[\u0C00-\u0C7F]/ },
  { script: 'kannada', regex: /[\u0C80-\u0CFF]/ },
  { script: 'malayalam', regex: /[\u0D00-\u0D7F]/ },
];

export function detectScriptForCodePoint(ch) {
  for (const entry of SCRIPT_CODEPOINT_RANGES) {
    if (entry.regex.test(ch)) {
      return entry.script;
    }
  }
  return null;
}

export function detectDominantScript(text = '', languageHint = '') {
  const counts = new Map();
  for (const ch of text) {
    const s = detectScriptForCodePoint(ch);
    if (s) {
      counts.set(s, (counts.get(s) || 0) + 1);
    }
  }
  let bestScript = null;
  let bestCount = 0;
  for (const [script, count] of counts.entries()) {
    if (count > bestCount) {
      bestScript = script;
      bestCount = count;
    }
  }
  if (bestScript) return bestScript;

  const langPrefix = String(languageHint || '')
    .trim()
    .toLowerCase()
    .split(/[-_]/)[0];
  return LANG_TO_SCRIPT[langPrefix] || 'latin';
}

export function resolveNotoFontPath(
  scriptKey,
  weight = 'regular',
  options = {}
) {
  const customDirs = Array.isArray(options.searchDirs)
    ? options.searchDirs
    : null;
  const cacheKey = customDirs ? null : `${scriptKey}:${weight}`;
  if (cacheKey && RESOLVED_FONT_PATH_CACHE.has(cacheKey)) {
    return RESOLVED_FONT_PATH_CACHE.get(cacheKey);
  }

  const spec = SCRIPT_FONT_FILES[scriptKey] || SCRIPT_FONT_FILES.latin;
  const candidates = weight === 'bold' ? spec.bold : spec.regular;
  const searchDirs = customDirs || [...SYSTEM_NOTO_DIRS, ...BUNDLED_NOTO_DIRS];

  for (const dir of searchDirs) {
    for (const file of candidates) {
      const fullPath = path.join(dir, file);
      if (fs.existsSync(fullPath)) {
        if (cacheKey) RESOLVED_FONT_PATH_CACHE.set(cacheKey, fullPath);
        return fullPath;
      }
    }
  }

  console.warn(
    `[Arzi PDF] Missing Noto font for script "${scriptKey}" (${candidates.join(', ')}). Checked system folders (${SYSTEM_NOTO_DIRS.join(', ')}) and bundled repo fonts/ (${BUNDLED_NOTO_DIRS.join(', ')}). Refusing to silently render missing-glyph boxes.`
  );
  if (cacheKey) RESOLVED_FONT_PATH_CACHE.set(cacheKey, null);
  return null;
}

function readCachedFontBuffer(fontPath) {
  if (!fontPath) return null;
  if (FONT_BUFFER_CACHE.has(fontPath)) {
    return FONT_BUFFER_CACHE.get(fontPath);
  }
  const buf = fs.readFileSync(fontPath);
  FONT_BUFFER_CACHE.set(fontPath, buf);
  return buf;
}

/**
 * Splits a single line of text into contiguous font runs so that:
 * - Indic / Arabic characters + combining marks + spaces/digits stay in their Noto script font
 *   (preserving OpenType GSUB/GPOS conjuncts and vowel signs cleanly)
 * - Characters not present in the script font (e.g. Latin IDs like "TN-456789" or "KA-2024")
 *   fall back seamlessly to NotoSans-Regular (or another script's Noto font) with zero .notdef boxes.
 */
export function segmentLineIntoFontRuns(line, primaryScript, fontSupportLookup) {
  if (!line) return [];

  const runs = [];
  let currentScript = null;
  let currentText = '';

  const flush = () => {
    if (currentText && currentScript) {
      runs.push({ script: currentScript, text: currentText });
    }
    currentText = '';
  };

  for (const ch of line) {
    const cp = ch.codePointAt(0);
    // Keep zero-width joiners/non-joiners attached to the active run so Indic/Arabic ligatures never break
    if (cp === 0x200c || cp === 0x200d) {
      if (!currentScript) currentScript = primaryScript;
      currentText += ch;
      continue;
    }

    const explicitScript = detectScriptForCodePoint(ch);
    let chosenScript;

    if (explicitScript) {
      chosenScript = explicitScript;
    } else if (cp === 0x20 || cp === 0x09) {
      // Keep whitespace in the current run when supported, preventing unnecessary font switches
      const preferred = currentScript || primaryScript;
      chosenScript = fontSupportLookup(preferred, cp) ? preferred : 'latin';
    } else if (fontSupportLookup(primaryScript, cp)) {
      chosenScript = primaryScript;
    } else {
      chosenScript = 'latin';
    }

    if (chosenScript !== currentScript) {
      flush();
      currentScript = chosenScript;
    }
    currentText += ch;
  }

  flush();
  return runs;
}

/**
 * Generates an A4 PDF buffer for a formal petition letter with embedded Google Noto fonts
 * matched to the letter's script (Devanagari, Tamil, Kannada, Telugu, Bengali, Malayalam,
 * Gujarati, Gurmukhi, Oriya, Arabic/Urdu, and Latin fallback).
 */
export async function generatePetitionPdf({
  letter,
  language = 'en',
  title = 'Arzi Formal Petition',
}) {
  const cleanLetter = String(letter || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();

  if (!cleanLetter) {
    throw new Error('Letter text is required to generate PDF');
  }

  const primaryScript = detectDominantScript(cleanLetter, language);
  const isRtl = primaryScript === 'arabic';

  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: 54, bottom: 54, left: 54, right: 54 },
    info: {
      Title: title,
      Creator: 'Arzi',
    },
    autoFirstPage: true,
    bufferPages: true,
  });

  const chunks = [];
  const pdfPromise = new Promise((resolve, reject) => {
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  // Register and cache font objects lazily by script key
  const loadedFonts = new Map();
  const ensureFontLoaded = (scriptKey) => {
    if (loadedFonts.has(scriptKey)) {
      return loadedFonts.get(scriptKey);
    }
    const fontPath = resolveNotoFontPath(scriptKey, 'regular');
    if (!fontPath) {
      loadedFonts.set(scriptKey, null);
      return null;
    }
    const fontId = `noto_${scriptKey}`;
    const fontBuffer = readCachedFontBuffer(fontPath);
    doc.registerFont(fontId, fontBuffer || fontPath);
    doc.font(fontId);
    const fkFont = doc._font?.font || null;
    const entry = { fontId, fontPath, fkFont };
    loadedFonts.set(scriptKey, entry);
    return entry;
  };

  // Preload Latin fallback and primary script font
  ensureFontLoaded('latin');
  const primaryFontEntry = ensureFontLoaded(primaryScript);
  if (primaryScript !== 'latin' && !primaryFontEntry) {
    console.warn(
      `[Arzi PDF] Cannot render "${primaryScript}" PDF without its Noto font; aborting instead of rendering boxes.`
    );
    throw new Error(
      `Missing Noto font for script "${primaryScript}" (install Noto fonts or bundle them in fonts/).`
    );
  }

  const fontSupportsCodePoint = (scriptKey, cp) => {
    const entry = ensureFontLoaded(scriptKey);
    if (!entry?.fkFont) return false;
    try {
      return Boolean(entry.fkFont.hasGlyphForCodePoint(cp));
    } catch {
      return false;
    }
  };

  const fontSize = isRtl ? 12.5 : 11.5;
  const lineGap = isRtl ? 7 : 5;
  const align = isRtl ? 'right' : 'left';

  doc.fillColor('#111827');

  const lines = cleanLetter.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];

    if (!rawLine.trim()) {
      doc.moveDown(0.65);
      continue;
    }

    const runs = segmentLineIntoFontRuns(
      rawLine,
      primaryScript,
      fontSupportsCodePoint
    );

    if (runs.length === 1) {
      const only = runs[0];
      const entry = ensureFontLoaded(only.script);
      if (only.script !== 'latin' && !entry) {
        console.warn(
          `[Arzi PDF] Missing Noto font for script "${only.script}"; aborting instead of rendering boxes.`
        );
        throw new Error(`Missing Noto font for script "${only.script}".`);
      }
      const chosen = entry || ensureFontLoaded('latin');
      if (chosen) doc.font(chosen.fontId);
      doc.fontSize(fontSize).text(only.text, {
        align,
        lineGap,
      });
      continue;
    }

    // Multi-script line (e.g. Tamil/Kannada prose + Latin ID like "TN-456789"):
    // keep all runs inline with continued: true so they wrap and flow naturally as one paragraph.
    for (let r = 0; r < runs.length; r += 1) {
      const run = runs[r];
      const entry = ensureFontLoaded(run.script);
      if (run.script !== 'latin' && !entry) {
        console.warn(
          `[Arzi PDF] Missing Noto font for script "${run.script}"; aborting instead of rendering boxes.`
        );
        throw new Error(`Missing Noto font for script "${run.script}".`);
      }
      const chosen = entry || ensureFontLoaded('latin');
      if (chosen) doc.font(chosen.fontId);
      const isLastRun = r === runs.length - 1;
      doc.fontSize(fontSize).text(run.text, {
        align,
        lineGap,
        continued: !isLastRun,
      });
    }
  }

  // Add subtle page numbering if the petition spans multiple pages
  const pageRange = doc.bufferedPageRange();
  if (pageRange.count > 1) {
    const latinEntry = ensureFontLoaded('latin');
    for (let p = 0; p < pageRange.count; p += 1) {
      doc.switchToPage(p);
      if (latinEntry) doc.font(latinEntry.fontId);
      doc
        .fontSize(9)
        .fillColor('#6b7280')
        .text(`Page ${p + 1} of ${pageRange.count}`, 54, doc.page.height - 36, {
          width: doc.page.width - 108,
          align: 'right',
        });
    }
  }

  doc.end();
  const buffer = await pdfPromise;

  const embeddedFonts = [...loadedFonts.entries()]
    .filter(([, v]) => Boolean(v?.fontPath))
    .map(([script, v]) => ({
      script,
      fontFile: path.basename(v.fontPath),
    }));

  return {
    buffer,
    primaryScript,
    embeddedFonts,
  };
}

/**
 * Diagnostic helper (used by automated tests) that validates every character in a
 * petition text resolves to a real glyph (zero .notdef / glyph id 0) in the selected
 * Noto fonts via fontkit OpenType shaping.
 */
export function inspectTextGlyphCoverage(letter, language = 'en') {
  const cleanLetter = String(letter || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();
  const primaryScript = detectDominantScript(cleanLetter, language);
  const doc = new PDFDocument({ size: 'A4' });

  const cache = new Map();
  const getFk = (scriptKey) => {
    if (cache.has(scriptKey)) return cache.get(scriptKey);
    const fontPath = resolveNotoFontPath(scriptKey, 'regular');
    if (!fontPath) return null;
    const id = `chk_${scriptKey}`;
    const fontBuffer = readCachedFontBuffer(fontPath);
    doc.registerFont(id, fontBuffer || fontPath);
    doc.font(id);
    const fk = doc._font?.font || null;
    cache.set(scriptKey, fk);
    return fk;
  };

  const supports = (scriptKey, cp) => {
    const fk = getFk(scriptKey);
    return Boolean(fk && fk.hasGlyphForCodePoint(cp));
  };

  let totalGlyphs = 0;
  const notdefCodePoints = [];
  const scriptsUsed = new Set();

  for (const line of cleanLetter.split('\n')) {
    if (!line.trim()) continue;
    const runs = segmentLineIntoFontRuns(line, primaryScript, supports);
    for (const run of runs) {
      scriptsUsed.add(run.script);
      const fk = getFk(run.script) || getFk('latin');
      if (!fk) continue;
      const layout = fk.layout(run.text);
      totalGlyphs += layout.glyphs.length;
      for (const glyph of layout.glyphs) {
        if (glyph.id === 0) {
          notdefCodePoints.push(...glyph.codePoints);
        }
      }
    }
  }

  return {
    primaryScript,
    scriptsUsed: [...scriptsUsed],
    totalGlyphs,
    notdefCount: notdefCodePoints.length,
    notdefCodePoints,
  };
}
