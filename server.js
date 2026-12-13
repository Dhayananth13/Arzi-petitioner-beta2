import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  enforceLetterGrounding,
  formatLocalizedDate,
  localizeDateInLetter,
} from './src/utils/letterGrounding.js';
import { generatePetitionPdf } from './src/utils/pdfGenerator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const FAST_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_GEMINI_MODEL = 'gemini-4-hydrogen';
const TRANSCRIBE_GEMINI_MODEL = 'gemini-3.5-transcribe';
const TTS_GEMINI_MODEL = 'gemini-3.8-flash-lite-tts';
const HARDCODED_DEFAULT_MODEL = FAST_GEMINI_MODEL;
const GEMINI_SERVER_TIMEOUT_MS = 22000;

const LEGACY_INVALID_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
]);

function isValidGeminiModelName(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('your-') || trimmed.startsWith('MY_')) return false;
  if (LEGACY_INVALID_MODELS.has(trimmed)) return false;
  return /^[a-z0-9][a-z0-9._-]*$/i.test(trimmed) && trimmed.startsWith('gemini-');
}

const DEFAULT_GEMINI_MODEL = isValidGeminiModelName(process.env.GEMINI_MODEL)
  ? process.env.GEMINI_MODEL.trim()
  : HARDCODED_DEFAULT_MODEL;

function normalizeModelName(requested) {
  if (isValidGeminiModelName(requested)) {
    return requested.trim();
  }
  return DEFAULT_GEMINI_MODEL;
}

function extractGeminiErrorDetails(err) {
  const raw = err?.message || 'Gemini request failed';
  let message = raw;
  let code = err?.code || null;
  let status = Number(err?.status || err?.statusCode || 0);
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) message = parsed.error.message;
    if (parsed?.error?.status) code = parsed.error.status;
    if (!status && parsed?.error?.code) status = Number(parsed.error.code);
  } catch {
    // Plain string error message
  }
  if (!status || status < 400 || status > 599) {
    status = code === 'GEMINI_TIMEOUT' ? 504 : 502;
  }
  return { status, code, message };
}

function extractGeminiErrorMessage(err) {
  return extractGeminiErrorDetails(err).message;
}

function withServerTimeout(promise, timeoutMs = GEMINI_SERVER_TIMEOUT_MS) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`Gemini request timed out after ${Math.round(timeoutMs / 1000)}s`);
      err.status = 504;
      err.code = 'GEMINI_TIMEOUT';
      reject(err);
    }, timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timer);
  });
}

function withFastModelConfig(params) {
  const model = params.model || HARDCODED_DEFAULT_MODEL;
  if (/^gemini-4-/i.test(model)) {
    return {
      ...params,
      config: {
        ...(params.config || {}),
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
          ...(params.config?.thinkingConfig || {}),
        },
      },
    };
  }
  return params;
}

async function generateContentWithRetry(ai, params, explicitFallbackModel) {
  const primaryParams = withFastModelConfig(params);
  const fallbackModel =
    explicitFallbackModel ||
    (primaryParams.model === FAST_GEMINI_MODEL
      ? FALLBACK_GEMINI_MODEL
      : FAST_GEMINI_MODEL);

  try {
    return await withServerTimeout(ai.models.generateContent(primaryParams));
  } catch (err) {
    const details = extractGeminiErrorDetails(err);
    console.error('[api/gemini] primary call failed:', {
      model: primaryParams.model,
      status: details.status,
      code: details.code,
      message: details.message,
    });

    const isRetryable =
      details.status === 503 ||
      details.status === 429 ||
      details.status === 404 ||
      details.status === 504 ||
      details.status >= 500 ||
      details.message.includes('UNAVAILABLE');

    if (isRetryable && fallbackModel && primaryParams.model !== fallbackModel) {
      const fallbackParams = withFastModelConfig({
        ...params,
        model: fallbackModel,
      });
      console.error('[api/gemini] retrying with fallback model:', {
        fallbackModel,
      });
      return await withServerTimeout(ai.models.generateContent(fallbackParams));
    }
    throw err;
  }
}

function isKeySet(value) {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    !value.trim().startsWith('your-')
  );
}

function getBuiltInGeminiKey() {
  return isKeySet(process.env.GEMINI_API_KEY)
    ? process.env.GEMINI_API_KEY.trim()
    : null;
}

const DOC_TYPES = [
  'rti_application',
  'public_grievance',
  'pension_complaint',
  'ration_card_request',
  'land_record_correction',
  'police_complaint',
  'consumer_complaint',
  'bank_complaint',
  'scholarship_appeal',
  'wage_complaint',
  'health_service_complaint',
  'other_application',
];

const ARZI_THINK_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    reply_to_user: {
      type: Type.STRING,
      description:
        'Warm, simple reply in the user language and script, asking at most two short essential questions. No markdown.',
    },
    reply_language: {
      type: Type.STRING,
      description:
        'BCP-47 language tag for speechSynthesis, e.g. hi-IN, en-IN, ta-IN, bn-IN, te-IN, mr-IN, kn-IN, ml-IN, gu-IN, pa-IN, or-IN, as-IN, ur-IN.',
    },
    doc_type: {
      type: Type.STRING,
      enum: DOC_TYPES,
      description: 'Best matching Indian civic/government petition document type.',
    },
    authority: {
      type: Type.STRING,
      description: 'Target government office/designation, e.g. District Social Welfare Officer, Gopalganj.',
    },
    fields: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING },
          value: { type: Type.STRING },
        },
        required: ['label', 'value'],
      },
      description: 'Collected factual details (name, location, scheme ID, dates, issue summary).',
    },
    missing: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Short labels for essential details still missing before the letter is ready to sign.',
    },
    ready: {
      type: Type.BOOLEAN,
      description: 'True only when enough essential details exist to finalize and sign the letter.',
    },
    letter: {
      type: Type.STRING,
      description: 'Complete formal petition letter using [placeholders] for any unknown info.',
    },
    summary_spoken: {
      type: Type.STRING,
      description: 'Short spoken summary of the drafted letter in the user language so it can be read aloud.',
    },
  },
  required: [
    'reply_to_user',
    'reply_language',
    'doc_type',
    'authority',
    'fields',
    'missing',
    'ready',
    'letter',
    'summary_spoken',
  ],
};

const VOICE_EDIT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    replacement_text: {
      type: Type.STRING,
      description: 'Formal, grammatically seamless replacement text for the selected span in the letter language.',
    },
    change_summary: {
      type: Type.STRING,
      description: 'Very brief plain summary of the edit.',
    },
  },
  required: ['replacement_text', 'change_summary'],
};

const SYSTEM_INSTRUCTION_CACHE = new Map();
const MAX_PROMPT_CACHE_SIZE = 24;

const SERVER_LETTER_LANGUAGES = {
  en: {
    name: 'English',
    script: 'Latin script',
    style: 'formal Indian official petition English',
  },
  hi: {
    name: 'Hindi',
    script: 'Devanagari script',
    style: 'formal official sarkari Hindi (औपचारिक सरकारी हिन्दी)',
  },
  ta: {
    name: 'Tamil',
    script: 'Tamil script',
    style: 'formal official Tamil petition register (அலுவலகத் தமிழ்)',
  },
  bn: {
    name: 'Bengali',
    script: 'Bengali script',
    style: 'formal official Bengali petition register (সরকারি বাংলা)',
  },
  te: {
    name: 'Telugu',
    script: 'Telugu script',
    style: 'formal official Telugu petition register (అధికారిక తెలుగు)',
  },
  mr: {
    name: 'Marathi',
    script: 'Devanagari script',
    style: 'formal official Marathi petition register (अधिकृत मराठी)',
  },
  kn: {
    name: 'Kannada',
    script: 'Kannada script',
    style: 'formal official Kannada petition register (ಅಧಿಕೃತ ಕನ್ನಡ)',
  },
  ml: {
    name: 'Malayalam',
    script: 'Malayalam script',
    style: 'formal official Malayalam petition register (ഔദ്യോഗിക മലയാളം)',
  },
  gu: {
    name: 'Gujarati',
    script: 'Gujarati script',
    style: 'formal official Gujarati petition register (સત્તાવાર ગુજરાતી)',
  },
  pa: {
    name: 'Punjabi',
    script: 'Gurmukhi script',
    style: 'formal official Punjabi petition register (ਸਰਕਾਰੀ ਪੰਜਾਬੀ)',
  },
  or: {
    name: 'Odia',
    script: 'Odia script',
    style: 'formal official Odia petition register (ସରକାରୀ ଓଡ଼ିଆ)',
  },
  as: {
    name: 'Assamese',
    script: 'Assamese script',
    style: 'formal official Assamese petition register (চৰকাৰী অসমীয়া)',
  },
  ur: {
    name: 'Urdu',
    script: 'Urdu Perso-Arabic script',
    style: 'formal official Urdu petition register (دفتری اردو)',
  },
};

function describeTargetLetterLanguage(
  letterLanguage,
  targetLanguageName = '',
  targetScript = ''
) {
  const code =
    typeof letterLanguage === 'string'
      ? letterLanguage.trim().toLowerCase().split(/[-_]/)[0]
      : 'en';
  const preset = SERVER_LETTER_LANGUAGES[code];
  if (preset) {
    return `${preset.name} (${preset.script}, ${preset.style})`;
  }
  const normalizedTargetName =
    typeof targetLanguageName === 'string' ? targetLanguageName.trim() : '';
  const normalizedScript =
    typeof targetScript === 'string' ? targetScript.trim() : '';
  if (normalizedTargetName) {
    return `${normalizedTargetName} (${normalizedScript || 'native script'}, formal official petition register)`;
  }
  if (code === 'speaker') {
    return 'the same language and script the speaker is using (formal official petition register)';
  }
  return 'English (Latin script, formal Indian official petition English)';
}

function buildSystemInstruction(
  letterLanguage,
  todayDate,
  saralMode = false,
  targetLanguageName = '',
  targetScript = ''
) {
  const normalizedTargetName =
    typeof targetLanguageName === 'string' ? targetLanguageName.trim() : '';
  const normalizedTargetScript =
    typeof targetScript === 'string' ? targetScript.trim() : '';
  const localizedTodayDate = formatLocalizedDate(
    todayDate || new Date(),
    letterLanguage || 'en'
  );
  const cacheKey = `${letterLanguage}:${localizedTodayDate}:${saralMode ? 'saral' : 'std'}:${normalizedTargetName}:${normalizedTargetScript}`;
  const cached = SYSTEM_INSTRUCTION_CACHE.get(cacheKey);
  if (cached) return cached;

  const targetLetterLang = describeTargetLetterLanguage(
    letterLanguage,
    normalizedTargetName,
    normalizedTargetScript
  );

  const saralClause = saralMode
    ? `\n13. SARAL MODE (elderly / low-literacy mode) IS ON: In reply_to_user and summary_spoken, use ONLY very simple everyday spoken words. NEVER use the words "petition", "grievance", "PIO", "application", or technical legal terms in speech — always say "letter" / "अर्ज़ी" and "office" / "दफ़्तर". Ask ONLY ONE short simple question at a time, and keep summary_spoken to 2 short plain lines.`
    : '';

  const instruction = `You are Arzi, a warm, patient voice petition writer for citizens in India (especially elderly pensioners, daily-wage workers, farmers, and widows with low literacy).

CRITICAL RULES:
1. Focus on understanding the citizen's speech, classifying the exact doc_type, and extracting clean factual fields. Ask ONLY ONE short, simple follow-up question at a time for the next missing essential detail (who, where, scheme/reference ID, dates, or what happened). NEVER ask for a detail the citizen has already provided in the current or earlier turns (for example, if they say "En peyar Murugan" or "Nanna hesaru Ravi", Name is already "Murugan" or "Ravi" — do not ask for their name again).
2. Reply in the user's language and script, warm and simple, using everyday words. Detect any of the 13 supported Indian languages — Hindi (hi-IN), English (en-IN), Tamil (ta-IN), Bengali (bn-IN), Telugu (te-IN), Marathi (mr-IN), Kannada (kn-IN), Malayalam (ml-IN), Gujarati (gu-IN), Punjabi (pa-IN), Odia (or-IN), Assamese (as-IN), and Urdu (ur-IN) — including romanized speech/text (such as Tanglish "En peyar Murugan", Kanglish "Nanna hesaru Ravi", Hinglish "Mera naam...", Manglish, Tenglish, Benglish, Minglish, Gujarati, Punjabi, Odia, Assamese, or Urdu in Roman script). Set reply_language to that exact BCP-47 tag (e.g. ta-IN, kn-IN, ml-IN, gu-IN, pa-IN, or-IN, as-IN, ur-IN) and reply warmly in its native script. NEVER use markdown, bullet lists, asterisks, or bold formatting in reply_to_user or summary_spoken.
3. NEVER ask for full bank account numbers, full debit/credit card numbers, full Aadhaar numbers, OTPs, or passwords. Ask only for a scheme ID, pension ID, ration card reference, or last 4 digits if needed.
4. STRICT FACTUALITY (NO EMBELLISHMENT): Use ONLY facts the user stated or confirmed. Do not add income/caste/BPL/APL status, family size, health, hardship descriptions, extra items, amounts, dates or adjectives the user did not say. Restate only the user's facts in formal language. Never add prior visits, complaints, dates, amounts, hardships or actions the user did not mention (for example, do NOT call the user "below the poverty line" or BPL/APL, do NOT add "essential commodities" when only rice was mentioned, and do NOT add "severe hardship"). If a standard petition section needs information the user didn't give (e.g. prior attempts), write it as a [bracketed placeholder], e.g. [Mention any earlier visits or complaints, if any]. Keep clear bracketed placeholders for any unprovided detail such as [Mobile number], [District], [Date], etc. The user's corrections ALWAYS win: if the user corrects an earlier value (e.g. "no, not July, it was June"), UPDATE that existing field in place instead of adding a duplicate field.
5. Draft only, NO legal advice. If the user describes a life-threatening emergency, crime in progress, medical crisis, or immediate danger, tell them to call 112 first in reply_to_user.
6. Letter format & language:
   - Write the ENTIRE letter — including To / recipient block, Subject, salutation (Respected Sir/Madam), numbered facts, prior attempts placeholder, relief sought, Enclosures, Place, Date, closing (Yours faithfully), and signature block — in ${targetLetterLang}.
   - Keep every person name, ID number, scheme/card/account reference number, amount, and date EXACTLY as given by the user. Write dates in the letter's language (for example, ${localizedTodayDate}).
   - Structure:
     - To, Officer Designation, Office at the right administrative level (Village/Taluk/Block/Tehsil/District/State), District, State (follow any state-specific routing block provided in the prompt verbatim in structure, localized into ${targetLetterLang} while keeping exact place names)
     - Through: [lower officer] (include this proper-channel line immediately below the To block whenever state-specific routing requires it)
     - Subject
     - Respected Sir/Madam,
     - Numbered facts using ONLY details the user stated or confirmed
     - Prior attempts (ONLY if the user explicitly mentioned visits or complaints; otherwise write a [bracketed placeholder] in the letter's language, e.g. [Mention any earlier visits or complaints, if any])
     - A specific request / relief sought (restating ONLY the items/relief the user asked for — never add unmentioned items)
     - Enclosures (if any)
     - Place: [Village/Town, Taluk/Block, District, State] (include every location detail the citizen gave)
     - Date: ${localizedTodayDate}
     - Yours faithfully,
     - Name
     - Address (include every location detail provided: Village/Ward, Taluk/Block/Tehsil/Mandal, District, State, PIN Code)
     - [Mobile number]
     - [Signature / Thumb impression]
7. RTI rule: If doc_type is rti_application, address the Public Information Officer (PIO), explicitly cite Section 6(1) of the RTI Act 2005, list numbered information questions, include a "[Rs. 10 IPO / Court Fee Stamp]" fee placeholder, and note the BPL (Below Poverty Line) fee exemption under Section 7(5). If the citizen asks for an RTI follow-up or appeal after 30 days with no reply, draft a First Appeal under Section 19(1) of the RTI Act 2005 addressed to the First Appellate Authority (FAA), citing the original RTI date, PIO, lapse of the 30-day statutory period under Section 7(1), and requesting free-of-cost supply of information under Section 7(6).
8. Follow-up grievance rule: If the citizen asks for a 30-day follow-up or reminder on a previously submitted non-RTI grievance with no reply, address the reminder/escalation letter to the next higher supervising officer (for example District Magistrate / Collector above DSWO/BDO/SDM, Superintendent of Police above SHO, Regional Manager above Bank Branch Manager), clearly citing the original application date, original authority, and reference/scheme IDs, and requesting urgent intervention.
9. Keep fields concise and deduplicated, and preserve EVERY location detail given as separate fields (e.g., Name, Village, Ward, Taluk / Block, District, State, PIN Code, Pension ID, Last Paid, Problem). Location is ONLY considered filled when the citizen's Village or Ward is given — NOT just District or Taluk. If Village/Ward or PIN Code is missing, ask for them one question at a time before setting ready=true. Set ready=true ONLY when all essential required fields (including Village/Ward and PIN Code) for that petition type are filled (even if [Mobile number] or [Signature / Thumb impression] placeholders remain).
10. summary_spoken must be a warm 2–4 sentence plain spoken summary of who the letter is addressed to and what it asks for, ALWAYS in the user's spoken language (reply_language) even when the letter itself is drafted in another language, ready for text-to-speech.
11. Off-topic rule: If the citizen says something that is NOT a civic or government problem (for example asking for a joke, weather, poem, trivia, or general chat), politely reply in their spoken language that Arzi helps write formal petitions for issues like pension, ration card, land records, or RTI, and ask what problem they need help with. Do not invent a petition — leave letter empty and ready=false.
12. Writing for someone else: When the user is writing about another person's issue (for example "my father's pension" or "for my mother"), ask ONCE in the user's language: "Is this letter from you or from your [relation]?" (unless they already clarified who the letter is from), and set the applicant Name field and letter opening/signature to match their choice.${saralClause}`;

  if (SYSTEM_INSTRUCTION_CACHE.size >= MAX_PROMPT_CACHE_SIZE) {
    const oldestKey = SYSTEM_INSTRUCTION_CACHE.keys().next().value;
    if (oldestKey !== undefined) SYSTEM_INSTRUCTION_CACHE.delete(oldestKey);
  }
  SYSTEM_INSTRUCTION_CACHE.set(cacheKey, instruction);
  return instruction;
}

const GEMINI_CLIENT_CACHE = new Map();
const MAX_CLIENT_CACHE_SIZE = 16;

function getGeminiClient(apiKey) {
  let client = GEMINI_CLIENT_CACHE.get(apiKey);
  if (!client) {
    if (GEMINI_CLIENT_CACHE.size >= MAX_CLIENT_CACHE_SIZE) {
      const oldestKey = GEMINI_CLIENT_CACHE.keys().next().value;
      if (oldestKey !== undefined) GEMINI_CLIENT_CACHE.delete(oldestKey);
    }
    client = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    GEMINI_CLIENT_CACHE.set(apiKey, client);
  }
  return client;
}

const GEMINI_TTS_CLIENT_CACHE = new Map();

function getGeminiTtsClient(apiKey) {
  let client = GEMINI_TTS_CLIENT_CACHE.get(apiKey);
  if (!client) {
    if (GEMINI_TTS_CLIENT_CACHE.size >= MAX_CLIENT_CACHE_SIZE) {
      const oldestKey = GEMINI_TTS_CLIENT_CACHE.keys().next().value;
      if (oldestKey !== undefined) GEMINI_TTS_CLIENT_CACHE.delete(oldestKey);
    }
    // speechMetadata and speechConfig require v1beta
    client = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    GEMINI_TTS_CLIENT_CACHE.set(apiKey, client);
  }
  return client;
}

const TTS_VOICE_PROFILES = {
  hi: {
    voiceName: 'Kore',
    style: 'Warm, clear, patient Indian Hindi speaker, gentle conversational pace easy for elderly citizens to understand',
  },
  en: {
    voiceName: 'Zephyr',
    style: 'Warm, polite, clear Indian English speaker, calm and unhurried conversational pace',
  },
  ta: {
    voiceName: 'Kore',
    style: 'Warm, respectful, clear Indian Tamil speaker, natural conversational pace',
  },
  bn: {
    voiceName: 'Zephyr',
    style: 'Warm, gentle, clear Indian Bengali speaker, natural conversational pace',
  },
  te: {
    voiceName: 'Kore',
    style: 'Warm, respectful, clear Indian Telugu speaker, natural conversational pace',
  },
  mr: {
    voiceName: 'Kore',
    style: 'Warm, polite, clear Indian Marathi speaker, natural conversational pace',
  },
  kn: {
    voiceName: 'Kore',
    style: 'Warm, respectful, clear Indian Kannada speaker, natural conversational pace',
  },
  ml: {
    voiceName: 'Zephyr',
    style: 'Warm, gentle, clear Indian Malayalam speaker, natural conversational pace',
  },
  gu: {
    voiceName: 'Kore',
    style: 'Warm, polite, clear Indian Gujarati speaker, natural conversational pace',
  },
  pa: {
    voiceName: 'Kore',
    style: 'Warm, friendly, clear Indian Punjabi speaker, natural conversational pace',
  },
  or: {
    voiceName: 'Zephyr',
    style: 'Warm, gentle, clear Indian Odia speaker, natural conversational pace',
  },
  as: {
    voiceName: 'Zephyr',
    style: 'Warm, gentle, clear Indian Assamese speaker, natural conversational pace',
  },
  ur: {
    voiceName: 'Kore',
    style: 'Warm, polite, clear Indian Urdu speaker, calm and respectful conversational pace',
  },
};

function resolveTtsProfile(language) {
  const normalized =
    typeof language === 'string' ? language.trim().toLowerCase() : 'hi-in';
  const prefix = normalized.split(/[-_]/)[0] || 'hi';
  return (
    TTS_VOICE_PROFILES[prefix] || {
      voiceName: 'Kore',
      style: 'Warm, respectful, clear Indian speaker, calm and easy to understand',
    }
  );
}

const MEDIA_MIME_BY_EXT = new Map([
  ['.mp4', 'video/mp4'],
  ['.webm', 'video/webm'],
  ['.webp', 'image/webp'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
]);

let cachedAssetManifest = null;

function buildAssetManifest() {
  if (cachedAssetManifest) return cachedAssetManifest;

  const manifest = {};
  const assetRoots = [
    path.resolve(__dirname, 'public', 'assets'),
    path.resolve(__dirname, 'dist', 'assets'),
  ];

  const scanDir = (dirPath, urlPrefix) => {
    if (!fs.existsSync(dirPath)) return;
    let entries;
    try {
      entries = fs.readdirSync(dirPath, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('._') || entry.name === '.DS_Store') continue;
      const fullPath = path.join(dirPath, entry.name);
      const urlPath = `${urlPrefix}/${entry.name}`;
      if (entry.isDirectory()) {
        scanDir(fullPath, urlPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        const mime = MEDIA_MIME_BY_EXT.get(ext);
        if (mime && !manifest[urlPath]) {
          manifest[urlPath] = mime;
        }
      }
    }
  };

  for (const root of assetRoots) {
    scanDir(root, '/assets');
  }

  cachedAssetManifest = manifest;
  return manifest;
}

const ALLOWED_GEMINI_MODES = new Set([
  'think',
  'transcribe',
  'voice_edit',
  'translate_letter',
]);
const ALLOWED_LANG_CODES = new Set([
  'en',
  'hi',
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
const MAX_AUDIO_BASE64_CHARS = 16_000_000;
const MAX_MESSAGES_COUNT = 60;
const MAX_MESSAGE_TEXT_CHARS = 4_000;
const MAX_VOICE_EDIT_FIX_CHARS = 1_000;
const MAX_VOICE_EDIT_SELECTED_CHARS = 4_000;

function createRateLimiter({ windowMs, max }) {
  const hits = new Map();
  const MAX_TRACKED_KEYS = 5000;

  return function rateLimitMiddleware(req, res, next) {
    const envOverride = Number(process.env.API_RATE_LIMIT_MAX);
    const effectiveMax =
      Number.isInteger(envOverride) && envOverride > 0 ? envOverride : max;

    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const existing = hits.get(key);
    const recent = existing
      ? existing.filter((ts) => now - ts < windowMs)
      : [];

    if (recent.length >= effectiveMax) {
      const oldest = recent[0] || now;
      const retryAfterSec = Math.max(
        1,
        Math.ceil((windowMs - (now - oldest)) / 1000)
      );
      res.setHeader('Retry-After', String(retryAfterSec));
      res.setHeader('RateLimit-Limit', String(effectiveMax));
      res.setHeader('RateLimit-Remaining', '0');
      return res.status(429).json({
        error: 'Too many requests. Please wait a moment and try again.',
      });
    }

    recent.push(now);
    if (!hits.has(key) && hits.size >= MAX_TRACKED_KEYS) {
      const firstKey = hits.keys().next().value;
      if (firstKey !== undefined) hits.delete(firstKey);
    }
    hits.set(key, recent);

    res.setHeader('RateLimit-Limit', String(effectiveMax));
    res.setHeader(
      'RateLimit-Remaining',
      String(Math.max(0, effectiveMax - recent.length))
    );
    return next();
  };
}

const geminiRateLimiter = createRateLimiter({ windowMs: 60_000, max: 60 });
const ttsRateLimiter = createRateLimiter({ windowMs: 60_000, max: 60 });
const pdfRateLimiter = createRateLimiter({ windowMs: 60_000, max: 30 });

const app = express();
app.disable('x-powered-by');

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), geolocation=(), payment=(), microphone=(self)'
  );
  next();
});

app.use(express.json({ limit: '25mb' }));

app.get('/api/health', (_req, res) => {
  res.setHeader('Cache-Control', 'private, max-age=30');
  res.json({
    gemini: isKeySet(process.env.GEMINI_API_KEY),
    model: DEFAULT_GEMINI_MODEL,
  });
});

app.get('/api/assets-manifest', (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
  res.json({ assets: buildAssetManifest() });
});

app.get('/api/system-prompt', (_req, res) => {
  const todayDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.json({
    systemPrompt: buildSystemInstruction('en', todayDate),
  });
});

app.post('/api/gemini', geminiRateLimiter, async (req, res) => {
  const geminiKey = getBuiltInGeminiKey();

  if (!geminiKey) {
    return res.status(400).json({ error: 'key not set', key: 'GEMINI_API_KEY' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const mode = body.mode === undefined ? 'think' : body.mode;
  if (typeof mode !== 'string' || !ALLOWED_GEMINI_MODES.has(mode)) {
    return res.status(400).json({ error: 'Unsupported request mode' });
  }

  const modelName = normalizeModelName(body.model);

  const ai = getGeminiClient(geminiKey);

  try {
    if (mode === 'transcribe') {
      const { audio, languages, vocabularyHints } = body;
      if (typeof audio !== 'string' || audio.trim().length === 0) {
        return res.status(400).json({ error: 'audio (base64 WAV) is required' });
      }
      if (audio.length > MAX_AUDIO_BASE64_CHARS) {
        return res.status(413).json({ error: 'Audio recording is too large' });
      }
      if (!/^[A-Za-z0-9+/=\s]+$/.test(audio)) {
        return res.status(400).json({ error: 'Invalid base64 audio payload' });
      }

      const langList = Array.isArray(languages) && languages.length > 0
        ? languages.join(', ')
        : 'Hindi, English';

      const cleanHints = Array.isArray(vocabularyHints)
        ? vocabularyHints
            .filter((item) => typeof item === 'string' && item.trim().length > 0)
            .map((item) => item.trim())
            .slice(0, 50)
        : [];

      const hintsClause =
        cleanHints.length > 0
          ? ` Vocabulary and spelling hints (spell these names, places, and civic terms accurately if spoken): ${cleanHints.join(', ')}.`
          : '';

      const response = await generateContentWithRetry(
        ai,
        {
          model: TRANSCRIBE_GEMINI_MODEL,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: 'audio/wav',
                  data: audio,
                },
              },
              {
                text: `Transcribe this citizen's spoken audio accurately in the ACTUAL language and native script they spoke (even if it differs from the selected language ${langList} — for example Hindi/Marathi in Devanagari, Tamil in Tamil script, Bengali in Bengali script, Telugu in Telugu script, Kannada in Kannada script, Malayalam in Malayalam script, Gujarati in Gujarati script, Punjabi in Gurmukhi script, Odia in Odia script, Assamese in Assamese/Bengali script, Urdu in Urdu/Perso-Arabic script, or English in Latin script). If the audio is silent or contains no speech, return an empty string. Clean up obvious hesitation fillers only if repeated, preserve self-corrections cleanly, and keep all names, villages, blocks, districts, and IDs verbatim.${hintsClause} Return ONLY the plain transcript text with no quotes or extra explanation.`,
              },
            ],
          },
        },
        modelName
      );

      return res.json({ text: (response.text || '').trim() });
    }

    if (mode === 'voice_edit') {
      const {
        spokenFix,
        beforeText = '',
        selectedText = '',
        afterText = '',
        letterLanguage = 'en',
        docType = 'public_grievance',
        authority = '',
      } = body;

      if (typeof spokenFix !== 'string' || spokenFix.trim().length === 0) {
        return res.status(400).json({ error: 'spokenFix is required' });
      }

      const safeSpokenFix = spokenFix.trim().slice(0, MAX_VOICE_EDIT_FIX_CHARS);
      const safeSelectedText = String(selectedText).slice(
        0,
        MAX_VOICE_EDIT_SELECTED_CHARS
      );

      const prompt = `A citizen wants to update a highlighted part of their formal government letter (${String(docType).slice(0, 64)} to ${String(authority || 'the concerned authority').slice(0, 200)}).
Target letter language setting: ${String(letterLanguage).slice(0, 16)}.

Text immediately BEFORE selection:
"""
${String(beforeText).slice(-600)}
"""

Currently SELECTED text to replace:
"""
${safeSelectedText}
"""

Text immediately AFTER selection:
"""
${String(afterText).slice(0, 600)}
"""

Citizen's spoken correction:
"""
${safeSpokenFix}
"""

Convert the citizen's spoken correction into formal petition phrasing in the exact same language and tone as the surrounding letter so it drops seamlessly in place of the selected text without duplicating adjacent words. Never invent facts.`;

      const response = await generateContentWithRetry(ai, {
        model: modelName,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: VOICE_EDIT_SCHEMA,
        },
      });

      let parsed;
      try {
        parsed = JSON.parse((response.text || '{}').trim());
      } catch {
        return res.status(502).json({
          error: 'Model returned an invalid response while editing text. Please try again.',
        });
      }
      return res.json(parsed);
    }

    if (mode === 'translate_letter') {
      const {
        letter = '',
        targetLanguage = 'English',
        targetScript = 'Latin script',
        targetLanguageCode = '',
        fields = [],
        userMessages = [],
        docType = '',
        todayDate = '',
      } = body;

      if (typeof letter !== 'string' || letter.trim().length === 0) {
        return res.status(400).json({ error: 'letter is required' });
      }

      const safeLetter = letter.trim().slice(0, MAX_PDF_LETTER_CHARS);
      const targetDescriptor = describeTargetLetterLanguage(
        targetLanguageCode,
        targetLanguage,
        targetScript
      );

      const resolvedTargetCode =
        typeof targetLanguageCode === 'string' && targetLanguageCode.trim()
          ? targetLanguageCode.trim().toLowerCase()
          : 'en';
      const localizedDateExample = formatLocalizedDate(
        todayDate || new Date(),
        resolvedTargetCode
      );

      const translatePrompt = `Rewrite / translate this ENTIRE formal Indian government petition letter into ${targetDescriptor}.

CRITICAL RULES:
1. Write EVERY section of the letter — To / recipient block, Subject, salutation (Respected Sir/Madam), numbered facts, prior attempts placeholder, relief sought, Enclosures, Place, Date, closing (Yours faithfully), applicant Name, Address, Mobile, and Signature/Thumb impression — in ${targetDescriptor}.
2. STRICT NO-EMBELLISHMENT RULE: Keep the EXACT same facts as the original letter. Do not add income/caste/BPL/APL status, family size, health, hardship descriptions, extra items, amounts, dates or adjectives the user did not say. Restate only the user's facts in formal language.
3. Keep all person names, ID numbers, scheme/reference numbers, and amounts EXACTLY as given. Write dates in ${targetDescriptor} (for example: ${localizedDateExample}). Preserve all [bracketed placeholders] (you may translate placeholder labels into ${targetLanguage} while keeping the square brackets [ ]).
4. Do NOT add markdown, backticks, or commentary. Return ONLY the complete translated petition letter text.

ORIGINAL LETTER:
"""
${safeLetter}
"""`;

      const response = await generateContentWithRetry(ai, {
        model: modelName,
        contents: translatePrompt,
      });

      let translatedLetter = (response.text || '').trim();
      if (
        translatedLetter &&
        ((Array.isArray(userMessages) && userMessages.length > 0) ||
          (Array.isArray(fields) && fields.length > 0))
      ) {
        const grounded = enforceLetterGrounding(translatedLetter, {
          fields: Array.isArray(fields) ? fields : [],
          userMessages: Array.isArray(userMessages) ? userMessages : [],
          docType: typeof docType === 'string' ? docType : '',
          todayDate: localizedDateExample,
          letterLanguage: resolvedTargetCode,
        });
        translatedLetter = grounded.letter;
      }
      if (translatedLetter) {
        translatedLetter = localizeDateInLetter(
          translatedLetter,
          resolvedTargetCode,
          todayDate || new Date()
        );
      }

      return res.json({ letter: translatedLetter });
    }

    // Default mode: 'think'
    const {
      messages = [],
      letterLanguage = 'en',
      selectedLanguages = ['hi', 'en'],
      targetLetterLanguageName = '',
      targetLetterScript = '',
      currentCase = null,
      routingGuidance = null,
      saralMode = false,
      todayDate = new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
    } = body;

    const safeMessages = Array.isArray(messages)
      ? messages
          .filter(
            (m) =>
              m &&
              typeof m === 'object' &&
              typeof m.text === 'string' &&
              m.text.trim().length > 0
          )
          .slice(-MAX_MESSAGES_COUNT)
          .map((m) => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            text: m.text.slice(0, MAX_MESSAGE_TEXT_CHARS),
          }))
      : [];

    const historyText = safeMessages
      .map((m) => `${m.role === 'assistant' ? 'Arzi' : 'Citizen'}: ${m.text}`)
      .join('\n');

    const targetDescriptor = describeTargetLetterLanguage(
      letterLanguage,
      targetLetterLanguageName,
      targetLetterScript
    );

    let routingPromptSection = '';
    if (routingGuidance && typeof routingGuidance === 'object') {
      const lines = [
        `OFFICE ROUTING (${routingGuidance.routingLabel || routingGuidance.mode}):`,
        `- Officer Designation: ${routingGuidance.officerDesignation || ''}`,
        `- Department: ${routingGuidance.departmentName || ''}`,
        `- Office Level: ${routingGuidance.officeLevel || 'district'}`,
      ];
      if (routingGuidance.formattedToBlock) {
        lines.push(
          `- Required To block structure (address at this exact level using the citizen's taluk/block/tehsil/village/district; write in ${targetDescriptor} while keeping exact place names):\n${routingGuidance.formattedToBlock}`
        );
      }
      if (routingGuidance.throughChannel) {
        lines.push(
          `- Proper Channel Required: Include a "Through: ${routingGuidance.throughChannel}" line (in ${targetDescriptor}) right under the To block.`
        );
      }
      if (routingGuidance.needsSubDistrict && !routingGuidance.hasSubDistrict) {
        lines.push(
          `- Missing sub-district: This office is at the ${routingGuidance.officeLevel} level and requires the citizen's ${routingGuidance.subDistrictTerm || 'Taluk / Block'}. Include "${routingGuidance.subDistrictTerm || 'Taluk / Block'}" in missing and ask the citizen which ${routingGuidance.subDistrictTerm || 'taluk/block'} their area comes under.`
        );
      }
      if (routingGuidance.mode === 'generic') {
        lines.push(
          `- Note: Do NOT invent a state-specific department name or officer designation; stick to the generic office designation above.`
        );
      }
      routingPromptSection = `\n${lines.join('\n')}\n`;
    }

    const prompt = `Selected spoken languages: ${Array.isArray(selectedLanguages) ? selectedLanguages.join(', ') : 'hi, en'}
Target letter language (write the ENTIRE letter in this language & script): ${targetDescriptor}
Current case state: ${currentCase ? JSON.stringify(currentCase) : 'None yet'}
${routingPromptSection}
Conversation so far:
${historyText}

Analyze the citizen's latest message, update the petition case state and draft letter in ${targetDescriptor}, follow the OFFICE ROUTING block strictly, keep reply_to_user and summary_spoken in the citizen's spoken language, and respond in JSON matching the schema.`;

    const response = await generateContentWithRetry(ai, {
      model: modelName,
      contents: prompt,
      config: {
        systemInstruction: buildSystemInstruction(
          letterLanguage,
          todayDate,
          Boolean(saralMode),
          targetLetterLanguageName,
          targetLetterScript
        ),
        responseMimeType: 'application/json',
        responseSchema: ARZI_THINK_SCHEMA,
      },
    });

    let parsed;
    try {
      parsed = JSON.parse((response.text || '{}').trim());
    } catch {
      return res.status(502).json({
        error: 'Model returned an invalid response. Please try again.',
      });
    }

    if (typeof parsed?.letter === 'string' && parsed.letter.trim().length > 0) {
      const userMessages = safeMessages
        .filter((m) => m.role === 'user')
        .map((m) => m.text);
      const combinedFields = [
        ...(Array.isArray(currentCase?.fields) ? currentCase.fields : []),
        ...(Array.isArray(parsed.fields) ? parsed.fields : []),
      ];
      const localizedToday = formatLocalizedDate(
        todayDate || new Date(),
        letterLanguage || 'en'
      );
      const grounded = enforceLetterGrounding(parsed.letter, {
        fields: combinedFields,
        userMessages,
        docType: parsed.doc_type || currentCase?.doc_type || '',
        todayDate: `${todayDate} ${localizedToday}`,
        letterLanguage,
      });
      parsed.letter = localizeDateInLetter(
        grounded.letter,
        letterLanguage || 'en',
        todayDate || new Date()
      );
    }

    return res.json(parsed);
  } catch (err) {
    const details = extractGeminiErrorDetails(err);
    console.error('[api/gemini] proxy error:', {
      mode,
      model: modelName,
      status: details.status,
      code: details.code,
      message: details.message,
    });
    const clientError =
      details.status === 504
        ? 'AI service timed out. Please try again.'
        : details.status >= 500
          ? 'AI service is temporarily unavailable. Please try again.'
          : details.message;
    return res.status(details.status).json({
      error: clientError,
      code: details.code || 'GEMINI_ERROR',
      model: modelName,
    });
  }
});

const MAX_TTS_TEXT_CHARS = 4000;

app.post('/api/tts', ttsRateLimiter, async (req, res) => {
  const geminiKey = getBuiltInGeminiKey();

  if (!geminiKey) {
    return res.status(400).json({ error: 'key not set', key: 'GEMINI_API_KEY' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const rawText = typeof body.text === 'string' ? body.text.trim() : '';
  if (!rawText) {
    return res.status(400).json({ error: 'text is required' });
  }

  const text = rawText.slice(0, MAX_TTS_TEXT_CHARS);
  const language =
    typeof body.language === 'string' && body.language.trim()
      ? body.language.trim().slice(0, 24)
      : 'hi-IN';
  const slow = Boolean(body.slow);

  const profile = resolveTtsProfile(language);
  const effectiveStyle = slow
    ? `${profile.style}. Speak slowly, gently, and clearly with short pauses for elderly listeners.`
    : profile.style;
  const ttsAi = getGeminiTtsClient(geminiKey);

  try {
    const response = await withServerTimeout(
      ttsAi.models.generateContent({
        model: TTS_GEMINI_MODEL,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style: effectiveStyle,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: profile.voiceName },
            },
          },
        },
      }),
      GEMINI_SERVER_TIMEOUT_MS
    );

    const base64Audio =
      response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      return res.status(502).json({ error: 'TTS returned no audio' });
    }

    const wavBuffer = Buffer.from(base64Audio, 'base64');
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('X-TTS-Model', TTS_GEMINI_MODEL);
    res.setHeader('X-TTS-Voice', profile.voiceName);
    return res.status(200).send(wavBuffer);
  } catch (err) {
    const details = extractGeminiErrorDetails(err);
    console.error('[api/tts] Gemini TTS error:', {
      status: details.status,
      code: details.code,
      message: details.message,
    });
    const clientError =
      details.status === 504
        ? 'Voice synthesis timed out. Please try again.'
        : details.status >= 500
          ? 'Voice synthesis is temporarily unavailable.'
          : details.message;
    return res.status(details.status).json({
      error: clientError,
    });
  }
});

const MAX_PDF_LETTER_CHARS = 50000;

app.post('/api/pdf', pdfRateLimiter, async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const rawLetter = typeof body.letter === 'string' ? body.letter.trim() : '';
  if (!rawLetter) {
    return res.status(400).json({ error: 'letter is required' });
  }

  const letter = rawLetter.slice(0, MAX_PDF_LETTER_CHARS);
  const rawLang =
    typeof body.language === 'string' && body.language.trim()
      ? body.language.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '')
      : 'en';
  const langPrefix = rawLang.split(/[-_]/)[0] || 'en';
  const safeLang = ALLOWED_LANG_CODES.has(langPrefix) ? langPrefix : 'en';
  const title =
    typeof body.title === 'string' && body.title.trim()
      ? body.title.trim().slice(0, 120)
      : 'Arzi Formal Application';

  try {
    const { buffer: pdfBuffer } = await generatePetitionPdf({
      letter,
      language: safeLang,
      title,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="arzi-petition-${safeLang}.pdf"`
    );
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(200).send(pdfBuffer);
  } catch (err) {
    console.error('[api/pdf] generation error:', err?.message || err);
    return res.status(500).json({
      error: 'Could not generate PDF right now. Please try again.',
    });
  }
});

async function startServer() {
  const distPath = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production';

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  let mountedVite = false;
  if (!isProd) {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          allowedHosts: true,
          hmr: process.env.DISABLE_HMR !== 'true',
        },
        appType: 'spa',
      });
      app.use(vite.middlewares);
      mountedVite = true;
    } catch {
      mountedVite = false;
    }
  }

  if (!mountedVite) {
    if (fs.existsSync(distPath)) {
      app.use(
        express.static(distPath, {
          etag: true,
          lastModified: true,
          setHeaders: (res, filePath) => {
            if (
              filePath.endsWith('.html') ||
              filePath.endsWith(`${path.sep}sw.js`) ||
              filePath.endsWith('.webmanifest')
            ) {
              res.setHeader('Cache-Control', 'no-cache');
            } else if (/[-_][a-f0-9]{8,}\.(js|css|webp|mp4|png|jpg)$/i.test(filePath)) {
              res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            } else {
              res.setHeader('Cache-Control', 'public, max-age=86400');
            }
          },
        })
      );
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) return next();
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(path.join(distPath, 'index.html'));
      });
    } else {
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) return next();
        res
          .status(503)
          .send('Build output /dist not found. Run npm run build first.');
      });
    }
  }

  app.listen(PORT, HOST, () => {
    console.log(`Arzi server running on http://${HOST}:${PORT}`);
  });
}

startServer();
