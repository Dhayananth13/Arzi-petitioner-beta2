import {
  CaseField,
  GEMINI_ONLY_SPEECH_LANGUAGES,
  LANGUAGE_OPTIONS_BY_CODE,
  LanguageCode,
} from '../types';
import { containsWakeWord } from './voiceCommands';

export function requiresGeminiSpeechInput(lang: LanguageCode): boolean {
  return GEMINI_ONLY_SPEECH_LANGUAGES.has(lang);
}

export const CORE_DICTIONARY_TERMS = [
  'RTI',
  'PIO',
  'BDO',
  'SDM',
  'Tehsildar',
  'Collector',
  'Gram Panchayat',
  'Aadhaar',
  'MGNREGA',
  'PM-KISAN',
  'CPGRAMS',
];

const DATE_OR_TIME_REGEX =
  /(\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2}|\d{4}|january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec|months?|years?|days?|since)\b|^\d+$)/i;

const EXCLUDED_FIELD_LABEL_REGEX =
  /date|since|last|period|month|problem|issue|summary/i;

export function buildDictionaryContext(
  fields: CaseField[],
  authority: string
): string[] {
  const terms = new Set<string>(CORE_DICTIONARY_TERMS);

  const addCandidate = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    // Skip sentences (more than 4 words or > 38 chars) and dates
    const words = clean.split(/\s+/);
    if (words.length > 4 || clean.length > 38) return;
    if (DATE_OR_TIME_REGEX.test(clean)) return;
    if (/^\[.*\]$/.test(clean)) return;
    terms.add(clean);
  };

  for (const field of fields) {
    if (EXCLUDED_FIELD_LABEL_REGEX.test(field.label)) {
      continue;
    }

    // Split multi-part names/locations by comma if helpful
    const parts = field.value.split(/[,/]+/);
    for (const part of parts) {
      addCandidate(part);
    }
  }

  if (authority) {
    authority.split(/[,]+/).forEach((part) => addCandidate(part));
  }

  return Array.from(terms);
}

export function extractUserName(fields: CaseField[]): {
  firstName?: string;
  lastName?: string;
} {
  const nameField = fields.find((f) => {
    const label = f.label.trim().toLowerCase();
    if (
      /father|mother|husband|wife|spouse|village|block|district|state|office|bank|scheme|department|authority/i.test(
        label
      )
    ) {
      return false;
    }
    return /\b(name|applicant|citizen|petitioner|नाम)\b/i.test(label);
  });
  if (!nameField || !nameField.value.trim()) return {};

  const parts = nameField.value.trim().split(/\s+/);
  if (parts.length === 0) return {};
  if (parts.length === 1) return { firstName: parts[0] };
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  };
}

const PREFERRED_VOICE_NAME_REGEX = /\b(google|natural|neural)\b/i;

export interface BrowserVoiceLike {
  name: string;
  lang: string;
  localService?: boolean;
}

/**
 * Picks the best available browser speechSynthesis voice for a target language.
 * Prefers voices with "Google", "Natural", or "Neural" in the name (exact BCP-47 first,
 * then language prefix). Returns null if no voice matches the requested language.
 */
export function pickBestBrowserVoice<T extends BrowserVoiceLike>(
  voices: readonly T[],
  lang: string
): T | null {
  if (!voices || voices.length === 0) return null;
  const lowerLang = (lang || 'en-IN').trim().toLowerCase().replace(/_/g, '-');
  const langPrefix = lowerLang.split('-')[0] || 'en';

  const candidates = voices.filter((voice) => {
    const vLang = (voice.lang || '').trim().toLowerCase().replace(/_/g, '-');
    return vLang === lowerLang || vLang.startsWith(`${langPrefix}-`) || vLang === langPrefix;
  });

  if (candidates.length === 0) return null;

  const scoreVoice = (voice: T): number => {
    const vLang = (voice.lang || '').trim().toLowerCase().replace(/_/g, '-');
    const isExact = vLang === lowerLang;
    const isHighQuality = PREFERRED_VOICE_NAME_REGEX.test(voice.name || '');
    let score = 0;
    if (isHighQuality) score += 100;
    if (isExact) score += 30;
    if (/natural|neural/i.test(voice.name || '')) score += 10;
    if (/google/i.test(voice.name || '')) score += 8;
    return score;
  };

  let best = candidates[0];
  let bestScore = scoreVoice(best);
  for (let i = 1; i < candidates.length; i += 1) {
    const s = scoreVoice(candidates[i]);
    if (s > bestScore) {
      best = candidates[i];
      bestScore = s;
    }
  }
  return best;
}

let cachedVoices: SpeechSynthesisVoice[] = [];
let voicesListenerAttached = false;

function getBrowserVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  if (!voicesListenerAttached) {
    voicesListenerAttached = true;
    window.speechSynthesis.addEventListener?.('voiceschanged', () => {
      try {
        cachedVoices = window.speechSynthesis.getVoices() || [];
      } catch {
        cachedVoices = [];
      }
    });
  }
  try {
    const live = window.speechSynthesis.getVoices() || [];
    if (live.length > 0) {
      cachedVoices = live;
    }
  } catch {
    // Ignore getVoices error
  }
  return cachedVoices;
}

export function speakText(
  text: string,
  lang = 'hi-IN',
  onEnd?: () => void,
  rate = 0.9,
  onNoVoiceAvailable?: () => void
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    if (text.trim()) {
      onNoVoiceAvailable?.();
    }
    onEnd?.();
    return false;
  }

  try {
    const voices = getBrowserVoices();
    const matchedVoice = pickBestBrowserVoice(voices, lang);

    // If the device has voices loaded and none support this language, report unavailable
    // rather than speaking gibberish in a mismatched language voice.
    if (voices.length > 0 && !matchedVoice) {
      onNoVoiceAvailable?.();
      onEnd?.();
      return false;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = rate;

    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onNoVoiceAvailable?.();
    onEnd?.();
    return false;
  }
}

const MAX_TTS_CACHE_ENTRIES = 60;
const ttsAudioCache = new Map<string, string>();
const ttsInFlight = new Map<string, Promise<string | null>>();

let activePlaybackId = 0;
let activeAudioEl: HTMLAudioElement | null = null;
let activeTtsAbort: AbortController | null = null;
let activeChunkAborts: Set<AbortController> = new Set();
let activeReaderStopHook: (() => void) | null = null;

function setCachedTtsUrl(key: string, objectUrl: string) {
  if (ttsAudioCache.has(key)) {
    const prev = ttsAudioCache.get(key);
    ttsAudioCache.delete(key);
    if (prev && prev !== objectUrl) {
      try {
        URL.revokeObjectURL(prev);
      } catch {
        // Ignore revoke errors
      }
    }
  } else if (ttsAudioCache.size >= MAX_TTS_CACHE_ENTRIES) {
    const oldestKey = ttsAudioCache.keys().next().value;
    if (oldestKey !== undefined) {
      const oldestUrl = ttsAudioCache.get(oldestKey);
      ttsAudioCache.delete(oldestKey);
      if (oldestUrl) {
        try {
          URL.revokeObjectURL(oldestUrl);
        } catch {
          // Ignore revoke errors
        }
      }
    }
  }
  ttsAudioCache.set(key, objectUrl);
}

export function stopSpeaking() {
  activePlaybackId += 1;

  if (activeReaderStopHook) {
    const hook = activeReaderStopHook;
    activeReaderStopHook = null;
    try {
      hook();
    } catch {
      // Ignore hook errors
    }
  }

  if (activeTtsAbort) {
    try {
      activeTtsAbort.abort();
    } catch {
      // Ignore abort errors
    }
    activeTtsAbort = null;
  }

  for (const ctrl of activeChunkAborts) {
    try {
      ctrl.abort();
    } catch {
      // Ignore abort errors
    }
  }
  activeChunkAborts.clear();

  if (activeAudioEl) {
    try {
      activeAudioEl.onended = null;
      activeAudioEl.onerror = null;
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // Ignore audio pause errors
    }
    activeAudioEl = null;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    }
  }
}

export type GeminiTtsMode = 'letter' | 'summary' | 'guide' | 'chat';

export interface SpeakWithGeminiOptions {
  text: string;
  lang?: string;
  cacheKey?: string;
  useGemini: boolean;
  slow?: boolean;
  rate?: number;
  mode?: GeminiTtsMode;
  headers?: Record<string, string>;
  onEnd?: () => void;
  onNoVoiceAvailable?: () => void;
}

async function fetchGeminiTtsAudioUrl(
  cacheKey: string,
  text: string,
  lang: string,
  slow: boolean,
  mode: GeminiTtsMode,
  headers: Record<string, string>,
  signal: AbortSignal
): Promise<string | null> {
  const cached = ttsAudioCache.get(cacheKey);
  if (cached) return cached;

  const existingPromise = ttsInFlight.get(cacheKey);
  if (existingPromise) return existingPromise;

  const requestPromise = (async (): Promise<string | null> => {
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({ text, language: lang, slow, mode }),
        signal,
      });

      if (!res.ok) return null;

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('audio/')) return null;

      const blob = await res.blob();
      if (!blob || blob.size === 0) return null;

      const objectUrl = URL.createObjectURL(blob);
      setCachedTtsUrl(cacheKey, objectUrl);
      return objectUrl;
    } catch {
      return null;
    } finally {
      ttsInFlight.delete(cacheKey);
    }
  })();

  ttsInFlight.set(cacheKey, requestPromise);
  return requestPromise;
}

export function speakWithGemini({
  text,
  lang = 'hi-IN',
  cacheKey,
  useGemini,
  slow = false,
  rate,
  mode = 'chat',
  headers = {},
  onEnd,
  onNoVoiceAvailable,
}: SpeakWithGeminiOptions): void {
  const cleanText = text.trim();
  stopSpeaking();

  if (!cleanText || typeof window === 'undefined') {
    onEnd?.();
    return;
  }

  const effectiveRate = rate ?? (slow ? 0.8 : 0.9);
  const playbackId = activePlaybackId;

  const finishIfCurrent = () => {
    if (playbackId === activePlaybackId) {
      onEnd?.();
    }
  };

  const fallbackToBrowser = () => {
    if (playbackId !== activePlaybackId) return;
    speakText(cleanText, lang, finishIfCurrent, effectiveRate, () => {
      if (playbackId === activePlaybackId) {
        onNoVoiceAvailable?.();
      }
    });
  };

  if (!useGemini || typeof Audio === 'undefined') {
    fallbackToBrowser();
    return;
  }

  const resolvedKey = `${mode}::${slow ? 'slow::' : ''}${cacheKey ? `${cacheKey}::` : ''}${lang.toLowerCase()}::${cleanText}`;
  const controller = new AbortController();
  activeTtsAbort = controller;

  void fetchGeminiTtsAudioUrl(
    resolvedKey,
    cleanText,
    lang,
    slow,
    mode,
    headers,
    controller.signal
  ).then((audioUrl) => {
    if (playbackId !== activePlaybackId) return;
    if (activeTtsAbort === controller) {
      activeTtsAbort = null;
    }

    if (!audioUrl) {
      fallbackToBrowser();
      return;
    }

    try {
      const audio = new Audio(audioUrl);
      if (slow) {
        audio.playbackRate = 0.88;
      }
      activeAudioEl = audio;

      audio.onended = () => {
        if (activeAudioEl === audio) activeAudioEl = null;
        finishIfCurrent();
      };
      audio.onerror = () => {
        if (activeAudioEl === audio) activeAudioEl = null;
        fallbackToBrowser();
      };

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (activeAudioEl === audio) activeAudioEl = null;
          fallbackToBrowser();
        });
      }
    } catch {
      fallbackToBrowser();
    }
  });
}

export interface ChunkedReaderItem {
  index: number;
  paragraphIndex: number;
  text: string;
}

export interface ChunkedReaderState {
  status: 'idle' | 'loading' | 'playing' | 'paused';
  mode: 'letter' | 'summary' | 'guide';
  chunkIndex: number;
  totalChunks: number;
  paragraphIndex: number | null;
  totalParagraphs: number;
}

export interface ChunkedReaderController {
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

export interface StartChunkedGeminiReaderOptions {
  chunks: readonly ChunkedReaderItem[];
  totalParagraphs: number;
  lang: string;
  cacheKeyPrefix: string;
  useGemini: boolean;
  slow?: boolean;
  mode?: 'letter' | 'summary' | 'guide';
  headers?: Record<string, string>;
  onStateChange: (state: ChunkedReaderState) => void;
  onEnd?: () => void;
  onNoVoiceAvailable?: () => void;
}

/**
 * Plays a multi-paragraph letter or guide seamlessly via Gemini TTS (/api/tts):
 * - Requests chunk 0 and starts playing immediately.
 * - Prefetches upcoming chunks (up to 2 ahead) in the background so transitions have no gaps.
 * - Supports Play/Pause/Stop and emits live paragraphIndex for letter highlighting.
 * - Falls back to best browser voice (Google/Natural/Neural, rate 0.9) only if Gemini TTS fails.
 */
export function startChunkedGeminiReader({
  chunks,
  totalParagraphs,
  lang,
  cacheKeyPrefix,
  useGemini,
  slow = false,
  mode = 'letter',
  headers = {},
  onStateChange,
  onEnd,
  onNoVoiceAvailable,
}: StartChunkedGeminiReaderOptions): ChunkedReaderController {
  stopSpeaking();

  const idleState: ChunkedReaderState = {
    status: 'idle',
    mode,
    chunkIndex: 0,
    totalChunks: 0,
    paragraphIndex: null,
    totalParagraphs: 0,
  };

  if (!chunks.length || typeof window === 'undefined') {
    onStateChange(idleState);
    onEnd?.();
    return { pause: () => undefined, resume: () => undefined, stop: () => undefined };
  }

  const playbackId = activePlaybackId;
  const effectiveRate = slow ? 0.8 : 0.9;
  const prefetchedPromises = new Map<number, Promise<string | null>>();

  let currentIdx = 0;
  let isPaused = false;
  let usingBrowserFallback = false;
  let resumeAfterLoad = false;

  const isAlive = () => playbackId === activePlaybackId;

  const emitState = (status: ChunkedReaderState['status'], idx: number) => {
    if (!isAlive()) return;
    const item = chunks[idx];
    onStateChange({
      status,
      mode,
      chunkIndex: idx,
      totalChunks: chunks.length,
      paragraphIndex: item ? item.paragraphIndex : null,
      totalParagraphs: Math.max(totalParagraphs, 1),
    });
  };

  const finishAll = () => {
    if (!isAlive()) return;
    if (activeReaderStopHook === cleanupOnStop) {
      activeReaderStopHook = null;
    }
    onStateChange(idleState);
    onEnd?.();
  };

  const cleanupOnStop = () => {
    onStateChange(idleState);
  };
  activeReaderStopHook = cleanupOnStop;

  const prefetchChunk = (idx: number): Promise<string | null> => {
    if (idx < 0 || idx >= chunks.length) return Promise.resolve(null);
    const existing = prefetchedPromises.get(idx);
    if (existing) return existing;

    if (!useGemini || typeof Audio === 'undefined') {
      const nullPromise = Promise.resolve(null);
      prefetchedPromises.set(idx, nullPromise);
      return nullPromise;
    }

    const chunk = chunks[idx];
    const cacheKey = `${mode}::${slow ? 'slow::' : ''}${cacheKeyPrefix}::${idx}::${lang.toLowerCase()}::${chunk.text}`;
    const ctrl = new AbortController();
    activeChunkAborts.add(ctrl);

    const p = fetchGeminiTtsAudioUrl(
      cacheKey,
      chunk.text,
      lang,
      slow,
      mode,
      headers,
      ctrl.signal
    ).finally(() => {
      activeChunkAborts.delete(ctrl);
    });

    prefetchedPromises.set(idx, p);
    return p;
  };

  const playChunkAt = (idx: number) => {
    if (!isAlive()) return;
    if (idx >= chunks.length) {
      finishAll();
      return;
    }

    currentIdx = idx;
    const chunk = chunks[idx];

    // Prefetch next 2 chunks in background for gapless playback
    if (idx + 1 < chunks.length) void prefetchChunk(idx + 1);
    if (idx + 2 < chunks.length) void prefetchChunk(idx + 2);

    const playWithBrowserFallback = () => {
      if (!isAlive()) return;
      usingBrowserFallback = true;
      if (isPaused) {
        emitState('paused', idx);
        return;
      }
      emitState('playing', idx);
      let voiceUnavailable = false;
      const started = speakText(
        chunk.text,
        lang,
        () => {
          if (!isAlive() || voiceUnavailable) return;
          if (isPaused) return;
          playChunkAt(idx + 1);
        },
        effectiveRate,
        () => {
          voiceUnavailable = true;
          if (!isAlive()) return;
          onNoVoiceAvailable?.();
          finishAll();
        }
      );
      if (!started && !voiceUnavailable) {
        finishAll();
      }
    };

    if (!useGemini || typeof Audio === 'undefined') {
      playWithBrowserFallback();
      return;
    }

    emitState('loading', idx);

    void prefetchChunk(idx).then((audioUrl) => {
      if (!isAlive()) return;

      if (!audioUrl) {
        playWithBrowserFallback();
        return;
      }

      try {
        const audio = new Audio(audioUrl);
        if (slow) {
          audio.playbackRate = 0.88;
        }
        activeAudioEl = audio;
        usingBrowserFallback = false;

        audio.onended = () => {
          if (activeAudioEl === audio) activeAudioEl = null;
          if (!isAlive()) return;
          playChunkAt(idx + 1);
        };

        audio.onerror = () => {
          if (activeAudioEl === audio) activeAudioEl = null;
          if (!isAlive()) return;
          playWithBrowserFallback();
        };

        if (isPaused) {
          resumeAfterLoad = true;
          emitState('paused', idx);
          return;
        }

        emitState('playing', idx);
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            if (activeAudioEl === audio) activeAudioEl = null;
            playWithBrowserFallback();
          });
        }
      } catch {
        playWithBrowserFallback();
      }
    });
  };

  playChunkAt(0);

  return {
    pause: () => {
      if (!isAlive() || isPaused) return;
      isPaused = true;
      if (activeAudioEl) {
        try {
          activeAudioEl.pause();
        } catch {
          // Ignore pause errors
        }
      } else if (usingBrowserFallback && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.pause();
        } catch {
          // Ignore synthesis pause errors
        }
      }
      emitState('paused', currentIdx);
    },
    resume: () => {
      if (!isAlive() || !isPaused) return;
      isPaused = false;
      if (activeAudioEl) {
        resumeAfterLoad = false;
        emitState('playing', currentIdx);
        try {
          const p = activeAudioEl.play();
          if (p && typeof p.catch === 'function') {
            p.catch(() => {
              // Ignore resume play rejection
            });
          }
        } catch {
          // Ignore resume errors
        }
      } else if (resumeAfterLoad) {
        resumeAfterLoad = false;
        playChunkAt(currentIdx);
      } else if (usingBrowserFallback && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        emitState('playing', currentIdx);
        try {
          window.speechSynthesis.resume();
        } catch {
          playChunkAt(currentIdx);
        }
      } else {
        playChunkAt(currentIdx);
      }
    },
    stop: () => {
      if (!isAlive()) return;
      stopSpeaking();
      onEnd?.();
    },
  };
}

interface BrowserRecognitionResultItem {
  transcript: string;
  confidence?: number;
}

interface BrowserRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<ArrayLike<BrowserRecognitionResultItem> & { length?: number; isFinal?: boolean }>;
}

interface BrowserRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: BrowserRecognitionEventLike) => void) | null;
  onspeechstart?: (() => void) | null;
  onspeechend?: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export interface BrowserSpeechOptions {
  /** Auto-stop after this many ms of silence once speech is heard (default 1500ms). */
  silenceMs?: number;
  /** Hard maximum turn duration in ms (default 30000ms). */
  maxDurationMs?: number;
  /** Timeout in ms if no speech is detected at all (default 7000ms). */
  noSpeechTimeoutMs?: number;
  /** When true (Noisy room hold-to-talk), disables silence auto-stop until user releases button. */
  holdToTalk?: boolean;
  /** Optional callback fired when recognition ends automatically (silence, onend, max_duration, no_speech). */
  onAutoEnd?: (reason: 'silence' | 'max_duration' | 'no_speech' | 'end') => void;
}

export interface BrowserSpeechMeta {
  confidence: number | null;
  durationMs: number;
}

export interface BrowserSpeechHandle {
  stop: () => void;
  cancel: () => void;
  getMeta: () => BrowserSpeechMeta;
  resultPromise: Promise<string>;
}

export function isBrowserSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as {
    SpeechRecognition?: new () => BrowserRecognitionInstance;
    webkitSpeechRecognition?: new () => BrowserRecognitionInstance;
  };
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
}

export function runBrowserSpeechRecognition(
  selectedLanguages: LanguageCode[],
  options: BrowserSpeechOptions = {}
): BrowserSpeechHandle {
  const win = window as unknown as {
    SpeechRecognition?: new () => BrowserRecognitionInstance;
    webkitSpeechRecognition?: new () => BrowserRecognitionInstance;
  };
  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;

  if (!Ctor) {
    return {
      stop: () => undefined,
      cancel: () => undefined,
      getMeta: () => ({ confidence: null, durationMs: 0 }),
      resultPromise: Promise.reject(
        new Error('Browser speech recognition not supported')
      ),
    };
  }

  const silenceMs = options.silenceMs ?? 1500;
  const maxDurationMs = options.maxDurationMs ?? 30_000;
  const noSpeechTimeoutMs = options.noSpeechTimeoutMs ?? 7000;
  const holdToTalk = Boolean(options.holdToTalk);

  const recognition = new Ctor();
  const primaryLang =
    LANGUAGE_OPTIONS_BY_CODE.get(selectedLanguages[0])?.bcp47 || 'hi-IN';

  recognition.lang = primaryLang;
  recognition.interimResults = true;
  recognition.continuous = true;
  recognition.maxAlternatives = 1;

  let latestTranscript = '';
  let hasSpeech = false;
  let settled = false;
  let cancelled = false;
  let manualStopped = false;
  let stopReason: 'silence' | 'max_duration' | 'no_speech' | 'end' | null = null;
  let speechStartedAt: number | null = null;
  let lastSpeechAt: number | null = null;
  let latestConfidence: number | null = null;

  let silenceTimer: number | null = null;
  let maxTimer: number | null = null;
  let noSpeechTimer: number | null = null;

  const clearTimers = () => {
    if (silenceTimer !== null) {
      window.clearTimeout(silenceTimer);
      silenceTimer = null;
    }
    if (maxTimer !== null) {
      window.clearTimeout(maxTimer);
      maxTimer = null;
    }
    if (noSpeechTimer !== null) {
      window.clearTimeout(noSpeechTimer);
      noSpeechTimer = null;
    }
  };

  const stopRecognitionSafely = (reason?: 'silence' | 'max_duration' | 'no_speech') => {
    if (reason && !stopReason) {
      stopReason = reason;
    }
    try {
      recognition.stop();
    } catch {
      // Ignore stop errors
    }
  };

  const armSilenceTimer = (delayMs: number) => {
    if (holdToTalk) return;
    if (silenceTimer !== null) {
      window.clearTimeout(silenceTimer);
    }
    if (delayMs <= 0) return;
    silenceTimer = window.setTimeout(() => {
      silenceTimer = null;
      stopRecognitionSafely('silence');
    }, delayMs);
  };

  const resultPromise = new Promise<string>((resolve, reject) => {
    const settleError = (code: string, message: string) => {
      if (settled) return;
      settled = true;
      clearTimers();
      const err = new Error(message) as Error & { code?: string };
      if (code) err.code = code;
      reject(err);
    };

    const settleSuccess = (text: string) => {
      if (settled) return;
      settled = true;
      clearTimers();
      resolve(text);
    };

    recognition.onspeechstart = () => {
      hasSpeech = true;
      const now = Date.now();
      if (speechStartedAt === null) {
        speechStartedAt = now;
      }
      lastSpeechAt = now;
      if (noSpeechTimer !== null) {
        window.clearTimeout(noSpeechTimer);
        noSpeechTimer = null;
      }
    };

    recognition.onspeechend = () => {
      if (settled || cancelled) return;
      if (speechStartedAt !== null) {
        lastSpeechAt = Date.now();
      }
      if (holdToTalk) return;
      if (hasSpeech && latestTranscript) {
        armSilenceTimer(Math.min(silenceMs, 1500));
      } else if (!hasSpeech) {
        stopRecognitionSafely('no_speech');
      }
    };

    recognition.onresult = (event) => {
      if (settled || cancelled) return;
      const parts: string[] = [];
      let confSum = 0;
      let confCount = 0;
      for (let i = 0; i < event.results.length; i += 1) {
        const resultItem = event.results[i]?.[0];
        const item = resultItem?.transcript;
        if (item) parts.push(item);
        if (
          typeof resultItem?.confidence === 'number' &&
          Number.isFinite(resultItem.confidence) &&
          resultItem.confidence > 0
        ) {
          confSum += resultItem.confidence;
          confCount += 1;
        }
      }
      const combined = parts.join(' ').trim();
      if (combined) {
        const now = Date.now();
        hasSpeech = true;
        if (speechStartedAt === null) {
          speechStartedAt = now;
        }
        lastSpeechAt = now;
        latestTranscript = combined;
        if (confCount > 0) {
          latestConfidence = confSum / confCount;
        }
        if (noSpeechTimer !== null) {
          window.clearTimeout(noSpeechTimer);
          noSpeechTimer = null;
        }
        armSilenceTimer(silenceMs);
      }
    };

    recognition.onerror = (event) => {
      if (cancelled || settled) return;
      const code = (event.error || '').trim();
      if (code === 'no-speech') {
        stopReason = 'no_speech';
        if (!manualStopped) {
          options.onAutoEnd?.('no_speech');
        }
        settleError('no-speech', 'No speech detected');
        return;
      }
      if (code === 'aborted' && latestTranscript) {
        if (!manualStopped) {
          options.onAutoEnd?.(stopReason || 'end');
        }
        settleSuccess(latestTranscript);
        return;
      }
      settleError(code, code || 'Speech recognition failed');
    };

    recognition.onend = () => {
      clearTimers();
      if (cancelled) {
        settleError('cancelled', 'Speech recognition cancelled');
        return;
      }
      if (!settled) {
        if (latestTranscript) {
          if (!manualStopped) {
            options.onAutoEnd?.(stopReason || 'end');
          }
          settleSuccess(latestTranscript);
        } else {
          if (!manualStopped) {
            options.onAutoEnd?.('no_speech');
          }
          settleError('no-speech', 'No speech detected');
        }
      }
    };

    if (maxDurationMs > 0) {
      maxTimer = window.setTimeout(() => {
        maxTimer = null;
        stopRecognitionSafely(latestTranscript ? 'max_duration' : 'no_speech');
      }, maxDurationMs);
    }

    if (!holdToTalk && noSpeechTimeoutMs > 0) {
      noSpeechTimer = window.setTimeout(() => {
        noSpeechTimer = null;
        if (!hasSpeech && !latestTranscript) {
          stopRecognitionSafely('no_speech');
        }
      }, noSpeechTimeoutMs);
    }

    try {
      recognition.start();
    } catch (err) {
      settled = true;
      clearTimers();
      reject(
        err instanceof Error
          ? err
          : new Error('Unable to start speech recognition')
      );
    }
  });

  return {
    stop: () => {
      manualStopped = true;
      clearTimers();
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors
      }
    },
    cancel: () => {
      cancelled = true;
      clearTimers();
      try {
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        if (typeof recognition.abort === 'function') {
          recognition.abort();
        } else {
          recognition.stop();
        }
      } catch {
        // Ignore abort errors
      }
    },
    getMeta: () => ({
      confidence: latestConfidence,
      durationMs:
        speechStartedAt !== null && lastSpeechAt !== null
          ? Math.max(0, lastSpeechAt - speechStartedAt)
          : 0,
    }),
    resultPromise,
  };
}

/**
 * Plays a brief, gentle two-tone chime when a wake word is detected.
 * Fails silently if Web Audio API is unavailable or blocked.
 */
export function playSoftWakeChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.06, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    playTone(523.25, 0, 0.09);
    playTone(659.25, 0.075, 0.11);

    window.setTimeout(() => {
      try {
        void ctx.close();
      } catch {
        // Ignore close errors
      }
    }, 350);
  } catch {
    // Never surface audio errors
  }
}

export interface WakeWordListenerOptions {
  selectedLanguages: LanguageCode[];
  shouldKeepListening: () => boolean;
  onWake: () => void;
  onPermissionDenied?: () => void;
}

/**
 * Continuously listens via browser SpeechRecognition (continuous + interimResults)
 * for wake words ("Arzi", "अर्ज़ी", "Bolo", "बोलो") and restarts on onend
 * only while shouldKeepListening() remains true. Never throws or surfaces UI errors.
 */
export function createWakeWordListener(
  options: WakeWordListenerOptions
): { stop: () => void } {
  const win =
    typeof window !== 'undefined'
      ? (window as unknown as {
          SpeechRecognition?: new () => BrowserRecognitionInstance;
          webkitSpeechRecognition?: new () => BrowserRecognitionInstance;
        })
      : null;
  const Ctor = win?.SpeechRecognition || win?.webkitSpeechRecognition;

  if (!Ctor) {
    return { stop: () => undefined };
  }

  let stopped = false;
  let activeRec: BrowserRecognitionInstance | null = null;
  let restartTimer: number | null = null;

  const clearRestart = () => {
    if (restartTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(restartTimer);
      restartTimer = null;
    }
  };

  const stopCurrentInstance = () => {
    const rec = activeRec;
    activeRec = null;
    if (!rec) return;
    try {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      if (typeof rec.abort === 'function') {
        rec.abort();
      } else {
        rec.stop();
      }
    } catch {
      // Ignore stop errors
    }
  };

  const startSession = () => {
    if (stopped || !options.shouldKeepListening()) return;
    stopCurrentInstance();

    try {
      const rec = new Ctor();
      activeRec = rec;
      const selectedCode = options.selectedLanguages[0] || 'hi';
      const primaryLang = GEMINI_ONLY_SPEECH_LANGUAGES.has(selectedCode)
        ? 'hi-IN'
        : LANGUAGE_OPTIONS_BY_CODE.get(selectedCode)?.bcp47 || 'hi-IN';

      rec.lang = primaryLang;
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 3;

      rec.onresult = (event) => {
        if (stopped || activeRec !== rec) return;
        const startIdx = typeof event.resultIndex === 'number' ? event.resultIndex : 0;
        for (let i = startIdx; i < event.results.length; i += 1) {
          const res = event.results[i];
          if (!res) continue;
          const altCount = typeof res.length === 'number' ? res.length : 1;
          for (let a = 0; a < altCount; a += 1) {
            const transcript = res[a]?.transcript || '';
            if (transcript && containsWakeWord(transcript)) {
              stopped = true;
              clearRestart();
              stopCurrentInstance();
              options.onWake();
              return;
            }
          }
        }
      };

      rec.onerror = (event) => {
        if (stopped || activeRec !== rec) return;
        const code = (event?.error || '').toLowerCase();
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          stopped = true;
          clearRestart();
          stopCurrentInstance();
          options.onPermissionDenied?.();
        } else if (code === 'language-not-supported' || code === 'not-supported') {
          // Silently fall back to Hindi wake listening if regional BCP-47 isn't supported
          stopCurrentInstance();
        }
      };

      rec.onend = () => {
        if (activeRec === rec) {
          activeRec = null;
        }
        if (stopped || !options.shouldKeepListening()) return;
        clearRestart();
        restartTimer = window.setTimeout(() => {
          restartTimer = null;
          startSession();
        }, 250);
      };

      rec.start();
    } catch {
      if (!stopped && options.shouldKeepListening()) {
        clearRestart();
        restartTimer = window.setTimeout(() => {
          restartTimer = null;
          startSession();
        }, 500);
      }
    }
  };

  startSession();

  return {
    stop: () => {
      stopped = true;
      clearRestart();
      stopCurrentInstance();
    },
  };
}

