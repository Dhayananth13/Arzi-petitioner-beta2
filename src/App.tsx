import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Volume2 } from 'lucide-react';
import { Header } from './components/Header';
import { ConversationPanel } from './components/ConversationPanel';
import { CaseCard } from './components/CaseCard';
import { LetterCard } from './components/LetterCard';
import { WhereToSubmitCard } from './components/WhereToSubmitCard';
import { SettingsModal } from './components/SettingsModal';
import { ApplicationsDrawer } from './components/ApplicationsDrawer';
import { HeroShowcase, StorySections } from './components/ShowcaseSections';

const FeedbackLogView = lazy(() =>
  import('./components/FeedbackLogView').then((m) => ({
    default: m.FeedbackLogView,
  }))
);
import {
  AppSettings,
  CaseState,
  ChatMessage,
  DocType,
  HealthStatus,
  LANGUAGE_OPTIONS_BY_CODE,
  LanguageCode,
  LetterSelection,
  SavedApplication,
} from './types';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  ActiveRecording,
  DEFAULT_MIN_SPEECH_BURST_MS,
  MIC_AUDIO_CONSTRAINTS,
  MicStopReason,
  startMicRecording,
} from './utils/audio';
import {
  BrowserSpeechHandle,
  ChunkedReaderController,
  ChunkedReaderState,
  buildDictionaryContext,
  createWakeWordListener,
  isBrowserSpeechRecognitionSupported,
  playSoftWakeChime,
  requiresGeminiSpeechInput,
  runBrowserSpeechRecognition,
  speakWithGemini,
  startChunkedGeminiReader,
  stopSpeaking,
} from './utils/speech';
import {
  AUDIO_UNAVAILABLE_NOTICE,
  DEFAULT_MAX_TTS_CHUNK_CHARS,
  prepareLetterForSpeech,
  prepareTextForSpeech,
  splitTextIntoSpeechChunks,
} from './utils/speechPrep';
import {
  findFieldSelectionInLetter,
  getHandsFreeGreeting,
  getMicStateLabel,
  getReadyLetterActionPrompt,
  isStopConversationCommand,
  parseReadyLetterCommand,
} from './utils/voiceCommands';
import {
  buildFollowUpUserPrompt,
  buildOfflineFollowUp,
  formatIndianDate,
  loadApplications,
  saveApplications,
  simulateThirtyDaysElapsed,
  upsertSubmittedApplication,
} from './utils/applications';
import {
  buildTemplateFallbackCase,
  buildTemplateLetter,
  detectDocTypeFromText,
  getOneMomentSpokenMessage,
  getRetrySpokenMessage,
} from './utils/templates';
import {
  bcp47ToLanguageCode,
  buildLocalizedPlainSummary,
  buildValidatedCaseTurn,
  detectLanguageFromText,
  extractOfflineFieldsFromUtterance,
  getOffTopicReply,
  getValidationBreakdown,
  isOffTopicUtterance,
  NormalizedTurnResult,
} from './utils/caseEngine';
import {
  EffortSnapshot,
  buildEffortSavedSpokenSentence,
  buildEffortSnapshot,
  formatEffortHeadline,
} from './utils/effortTracker';
import {
  OFFICE_ROUTING_TABLE,
  RequiredFieldSpec,
  hasSubDistrictValue,
  resolveOfficeRouting,
} from './data/officeRouting';
import {
  SaralPendingConfirmation,
  buildSaralCaseSnapshot,
  buildSaralConfirmationPrompt,
  buildSaralReadySpeechAndReply,
  buildSaralRepeatYesNoPrompt,
  buildSaralRetryFieldPrompt,
  extractSaralConfirmationItems,
  getSaralFieldQuestion,
  getSaralOffTopicReply,
  getSaralWhatsAppDeclinedReply,
  getSaralWhatsAppOpeningReply,
  loadSaralMode,
  parseYesNoAnswer,
  saveSaralMode,
  simplifySpeechForSaral,
} from './utils/saralMode';
import {
  INITIAL_SUBMISSION_CHECKLIST,
  SubmissionChecklistKey,
  SubmissionChecklistState,
  applyChecklistVoiceAction,
  buildChecklistTickSpokenAck,
  buildSubmissionGuidance,
  buildSubmissionSpokenScript,
  parseChecklistVoiceCommand,
} from './utils/submissionGuide';
import {
  appendFeedbackEntry,
  buildFeedbackPrompt,
  buildFeedbackThankYou,
  createFeedbackEntry,
  isAllGoodFeedback,
  isFeedbackHash,
} from './utils/feedbackLog';
import {
  formatLocalizedDate,
  getLetterLanguageMeta,
  isLanguageCode,
  localizeDateInLetter,
  resolveDefaultLetterLanguage,
  resolveStateToggleLanguage,
} from './utils/letterLanguage';
import {
  LANGUAGE_DETECT_MIN_CONFIDENCE,
  NOISY_ROOM_SUGGESTION_THRESHOLD,
  VoiceDetailToConfirm,
  buildLanguageSwitchQuestion,
  buildLanguageSwitchedReply,
  buildVoiceConfirmPrompt,
  countWords,
  detectLanguageWithConfidence,
  evaluateLanguageLockTurn,
  evaluateTranscriptNoise,
  extractVoiceDetailToConfirm,
  getHoldToTalkLabel,
  getNoisyRepeatPrompt,
  getNoisyRoomSuggestionPrompt,
  getVoiceRetryDetailPrompt,
  isVoiceNoiseMismatch,
  parseVoiceYesNo,
} from './utils/voiceGuard';
import {
  buildSwitchedLanguageToast,
  detectBrowserPreferredLanguage,
  getUiStrings,
} from './utils/uiStrings';

const AI_THINK_TIMEOUT_MS = 25000;
const HANDS_FREE_INACTIVITY_MS = 5 * 60 * 1000;
import {
  DEMO_ARZI_FINAL_REPLY,
  DEMO_ARZI_QUESTION,
  DEMO_CLEAN_TURN_1,
  DEMO_RAW_SEGMENTS,
  DEMO_USER_ANSWER,
  getDemoCasePartial,
  getDemoCaseReady,
} from './data/demoScript';

const SETTINGS_STORAGE_KEY = 'arzi_settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  speechEngine: 'auto',
  geminiModel: 'gemini-3.5-flash-lite',
  letterLanguage: 'auto',
  speakReplies: true,
  helperDemoView: false,
};

function loadSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings> & {
      speechEngine?: string;
    };
    const normalizedEngine: AppSettings['speechEngine'] =
      parsed.speechEngine === 'gemini' ||
      parsed.speechEngine === 'browser' ||
      parsed.speechEngine === 'auto'
        ? parsed.speechEngine
        : 'auto';
    const rawModel =
      typeof parsed.geminiModel === 'string' ? parsed.geminiModel.trim() : '';
    const migratedModel =
      !rawModel ||
      rawModel === 'gemini-4-hydrogen' ||
      rawModel === 'gemini-3.1-flash-lite' ||
      rawModel === 'gemini-2.5-flash'
        ? DEFAULT_SETTINGS.geminiModel
        : rawModel;
    const normalizedLetterLanguage: AppSettings['letterLanguage'] =
      parsed.letterLanguage === 'auto' || parsed.letterLanguage === 'speaker'
        ? 'auto'
        : isLanguageCode(parsed.letterLanguage)
          ? parsed.letterLanguage
          : DEFAULT_SETTINGS.letterLanguage;
    const merged: AppSettings = {
      speechEngine: normalizedEngine,
      geminiModel: migratedModel,
      letterLanguage: normalizedLetterLanguage,
      speakReplies:
        typeof parsed.speakReplies === 'boolean'
          ? parsed.speakReplies
          : DEFAULT_SETTINGS.speakReplies,
      helperDemoView: Boolean(parsed.helperDemoView),
    };
    return merged;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(next: AppSettings) {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

function createId(prefix = 'msg'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

const HEALTH_CACHE_TTL_MS = 30_000;
let cachedHealth: { data: HealthStatus; fetchedAt: number } | null = null;
let healthInFlight: Promise<HealthStatus> | null = null;

export function resetHealthCache() {
  cachedHealth = null;
  healthInFlight = null;
}

function fetchHealthCached(): Promise<HealthStatus> {
  if (cachedHealth && Date.now() - cachedHealth.fetchedAt < HEALTH_CACHE_TTL_MS) {
    return Promise.resolve(cachedHealth.data);
  }
  if (!healthInFlight) {
    healthInFlight = fetch('/api/health')
      .then((res) => res.json())
      .then((data: HealthStatus) => {
        const normalized: HealthStatus = {
          gemini: Boolean(data?.gemini),
          model: typeof data?.model === 'string' ? data.model : undefined,
        };
        cachedHealth = { data: normalized, fetchedAt: Date.now() };
        return normalized;
      })
      .catch(() => ({ gemini: false }))
      .finally(() => {
        healthInFlight = null;
      });
  }
  return healthInFlight;
}

export default function App() {
  const [health, setHealth] = useState<HealthStatus>(
    () => cachedHealth?.data || { gemini: false }
  );
  const [healthLoaded, setHealthLoaded] = useState<boolean>(() =>
    Boolean(cachedHealth)
  );
  const [letterReaderState, setLetterReaderState] =
    useState<ChunkedReaderState | null>(null);
  const [audioUnavailableNotice, setAudioUnavailableNotice] = useState<
    string | null
  >(null);
  const letterReaderControllerRef = useRef<ChunkedReaderController | null>(null);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [applications, setApplications] = useState<SavedApplication[]>(() =>
    loadApplications()
  );
  const [applicationsOpen, setApplicationsOpen] = useState(false);
  const [hasDemoSession, setHasDemoSession] = useState(false);
  const { isInstallable, install: installPwa } = usePWAInstall();

  // Single shared currentLanguage state for the entire app (Header, Hero, Chat, Mic, Case, Letter, Where to submit).
  // Initialized strictly from navigator.languages (falls back to English with rotating hero heading).
  const [browserLangInit] = useState(() => detectBrowserPreferredLanguage());
  const [currentLanguage, setCurrentLanguageState] = useState<LanguageCode>(
    () => browserLangInit.language
  );
  const selectedLanguages = useMemo<LanguageCode[]>(
    () => [currentLanguage],
    [currentLanguage]
  );
  const setSelectedLanguages = useCallback(
    (next: LanguageCode[] | ((prev: LanguageCode[]) => LanguageCode[])) => {
      setCurrentLanguageState((prev) => {
        const resolved = typeof next === 'function' ? next([prev]) : next;
        return resolved[0] || prev;
      });
    },
    []
  );
  const ui = useMemo(() => getUiStrings(currentLanguage), [currentLanguage]);
  const [languageLocked, setLanguageLocked] = useState(false);
  const [noisyRoomMode, setNoisyRoomMode] = useState(false);
  const [languageSwitchToast, setLanguageSwitchToast] = useState<string | null>(null);
  const [isTranslatingLetter, setIsTranslatingLetter] = useState(false);
  const [manualLetterLang, setManualLetterLang] = useState<LanguageCode | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [caseState, setCaseState] = useState<CaseState | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [isVoiceEditing, setIsVoiceEditing] = useState(false);
  const [isRefiningEdit, setIsRefiningEdit] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isDemoRunning, setIsDemoRunning] = useState(false);
  const [statusText, setStatusText] = useState('Ready to listen');
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [showTemplateFallback, setShowTemplateFallback] = useState(false);
  const [focusTypingSignal, setFocusTypingSignal] = useState(0);
  const [resetSignal, setResetSignal] = useState(0);
  const lastUserStatementRef = useRef<string>('');
  const manualLetterLangRef = useRef<LanguageCode | null>(null);
  const languageToastTimerRef = useRef<number | null>(null);
  const browserUnsupportedLangsRef = useRef<Set<LanguageCode>>(new Set());
  const languageLockedRef = useRef(false);
  const noisyRoomModeRef = useRef(false);
  const otherLangStreakRef = useRef<{ lang: LanguageCode | null; count: number }>({
    lang: null,
    count: 0,
  });
  const pendingLanguageSwitchRef = useRef<LanguageCode | null>(null);
  const pendingVoiceConfirmRef = useRef<VoiceDetailToConfirm | null>(null);
  const consecutiveNoiseTurnsRef = useRef(0);
  const lastTurnLowConfidenceRef = useRef(false);

  const userTextsForLetterLang = useMemo(
    () =>
      messages
        .filter((m) => m.role === 'user' && !m.isOptimistic && m.status !== 'error')
        .map((m) => m.text),
    [messages]
  );

  const stateOfficialLanguage = useMemo<LanguageCode>(
    () =>
      resolveStateToggleLanguage({
        docType: caseState?.doc_type,
        authority: caseState?.authority,
        fields: caseState?.fields,
        spokenLanguage: selectedLanguages[0] || 'en',
        userTexts: userTextsForLetterLang,
      }),
    [
      caseState?.authority,
      caseState?.doc_type,
      caseState?.fields,
      selectedLanguages,
      userTextsForLetterLang,
    ]
  );

  const activeLetterLanguage = useMemo<LanguageCode>(() => {
    if (caseState?.isOfflineEnglishFallback) {
      return 'en';
    }
    if (manualLetterLang) {
      return manualLetterLang;
    }
    if (caseState?.letterLanguage) {
      return caseState.letterLanguage;
    }
    if (
      settings.letterLanguage !== 'auto' &&
      settings.letterLanguage !== 'speaker' &&
      isLanguageCode(settings.letterLanguage)
    ) {
      return settings.letterLanguage;
    }
    return resolveDefaultLetterLanguage({
      docType: caseState?.doc_type,
      authority: caseState?.authority,
      fields: caseState?.fields,
      spokenLanguage: selectedLanguages[0] || 'en',
      userTexts: userTextsForLetterLang,
    });
  }, [
    caseState?.authority,
    caseState?.doc_type,
    caseState?.fields,
    caseState?.isOfflineEnglishFallback,
    caseState?.letterLanguage,
    manualLetterLang,
    selectedLanguages,
    settings.letterLanguage,
    userTextsForLetterLang,
  ]);

  const resolvedRouting = useMemo(
    () =>
      caseState
        ? resolveOfficeRouting(
            caseState.doc_type,
            caseState.fields,
            userTextsForLetterLang
          )
        : null,
    [caseState, userTextsForLetterLang]
  );

  const mobileProgressValidation = useMemo(
    () => getValidationBreakdown(caseState, userTextsForLetterLang),
    [caseState, userTextsForLetterLang]
  );

  const isWakeWordSupported = useMemo(
    () => isBrowserSpeechRecognitionSupported(),
    []
  );
  const isHandsFreeSupported = useMemo(
    () =>
      isBrowserSpeechRecognitionSupported() ||
      (typeof navigator !== 'undefined' &&
        Boolean(navigator.mediaDevices?.getUserMedia)),
    []
  );
  const [handsFreeEnabled, setHandsFreeEnabled] = useState(false);
  const [handsFreePaused, setHandsFreePaused] = useState(false);
  const [handsFreeListening, setHandsFreeListening] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );
  const [externalLetterSelection, setExternalLetterSelection] = useState<{
    selection: LetterSelection;
    seq: number;
  } | null>(null);

  const recordingRef = useRef<ActiveRecording | null>(null);
  const browserRecRef = useRef<BrowserSpeechHandle | null>(null);
  const activeRecordingTokenRef = useRef(0);
  const isFinalizingMicRef = useRef(false);
  const pendingSelectionRef = useRef<LetterSelection | null>(null);
  const demoTimersRef = useRef<number[]>([]);
  const letterEditTimerRef = useRef<number | null>(null);
  const lastCommittedLetterRef = useRef<string>('');
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const conversationPanelRef = useRef<HTMLDivElement | null>(null);
  const caseCardRef = useRef<HTMLDivElement | null>(null);
  const letterCardRef = useRef<HTMLDivElement | null>(null);

  const wakeListenerRef = useRef<{ stop: () => void } | null>(null);
  const wakeTriggerTimerRef = useRef<number | null>(null);
  const handsFreeInactivityTimerRef = useRef<number | null>(null);
  const handsFreeAutoListenTimerRef = useRef<number | null>(null);
  const consecutiveNoSpeechTurnsRef = useRef(0);
  const handsFreeAwaitingReadyChoiceRef = useRef(false);
  const readFullLetterNextRef = useRef(false);
  const selectedLanguagesRef = useRef<LanguageCode[]>(selectedLanguages);
  const handsFreeEnabledRef = useRef(handsFreeEnabled);
  const handsFreePausedRef = useRef(handsFreePaused);
  const isTabHiddenRef = useRef(isTabHidden);
  const isRecordingRef = useRef(isRecording);
  const isVoiceEditingRef = useRef(isVoiceEditing);
  const isBusyRef = useRef(isBusy);
  const isSpeakingRef = useRef(isSpeaking);
  const startMicListeningRef = useRef<() => Promise<void>>(async () => {});
  const finalizeMicCaptureRef = useRef<
    (reason: MicStopReason, token?: number) => Promise<void>
  >(async () => {});
  const handleResumeHandsFreeRef = useRef<() => void>(() => {});
  const handleToggleVoiceEditRef = useRef<
    (selection: LetterSelection | null, bypassBusyCheck?: boolean) => Promise<void>
  >(async () => {});

  const [effortTapCount, setEffortTapCount] = useState(0);
  const [effortVoiceTurns, setEffortVoiceTurns] = useState(0);
  const [readyEffortSnapshot, setReadyEffortSnapshot] =
    useState<EffortSnapshot | null>(null);
  const effortStartedAtRef = useRef<number | null>(null);
  const effortTapCountRef = useRef(0);
  const effortVoiceTurnsRef = useRef(0);
  const effortUsedTypingRef = useRef(false);
  const readyEffortSnapshotRef = useRef<EffortSnapshot | null>(null);
  const ignoreProgrammaticTapRef = useRef(false);

  const [saralMode, setSaralMode] = useState<boolean>(() => loadSaralMode());
  const [saralPendingQueue, setSaralPendingQueue] = useState<
    SaralPendingConfirmation[]
  >([]);
  const [saralAwaitingWhatsApp, setSaralAwaitingWhatsApp] = useState(false);
  const [submissionChecklist, setSubmissionChecklist] =
    useState<SubmissionChecklistState>(INITIAL_SUBMISSION_CHECKLIST);
  const [showFeedbackLog, setShowFeedbackLog] = useState<boolean>(() =>
    isFeedbackHash()
  );
  const saralModeRef = useRef(saralMode);
  const saralPendingQueueRef = useRef(saralPendingQueue);
  const saralDeferredQueueRef = useRef<SaralPendingConfirmation[]>([]);
  const saralAwaitingWhatsAppRef = useRef(saralAwaitingWhatsApp);
  const saralLastAskedFieldRef = useRef<RequiredFieldSpec | undefined>(undefined);
  const submissionChecklistRef = useRef(submissionChecklist);
  const awaitingFeedbackRef = useRef(false);
  const feedbackPromptedRef = useRef(false);
  const feedbackTimerRef = useRef<number | null>(null);

  selectedLanguagesRef.current = selectedLanguages;
  handsFreeEnabledRef.current = handsFreeEnabled;
  handsFreePausedRef.current = handsFreePaused;
  isTabHiddenRef.current = isTabHidden;
  isRecordingRef.current = isRecording;
  isVoiceEditingRef.current = isVoiceEditing;
  isBusyRef.current = isBusy;
  isSpeakingRef.current = isSpeaking;
  saralModeRef.current = saralMode;
  saralPendingQueueRef.current = saralPendingQueue;
  saralAwaitingWhatsAppRef.current = saralAwaitingWhatsApp;
  submissionChecklistRef.current = submissionChecklist;

  const resetSubmissionChecklist = useCallback(() => {
    submissionChecklistRef.current = INITIAL_SUBMISSION_CHECKLIST;
    setSubmissionChecklist(INITIAL_SUBMISSION_CHECKLIST);
  }, []);

  const resetFeedbackFlow = useCallback(() => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
    awaitingFeedbackRef.current = false;
    feedbackPromptedRef.current = false;
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncFeedbackHash = () => {
      setShowFeedbackLog(isFeedbackHash());
    };
    window.addEventListener('hashchange', syncFeedbackHash);
    return () => {
      window.removeEventListener('hashchange', syncFeedbackHash);
    };
  }, []);

  const showLanguageToast = useCallback((code: LanguageCode) => {
    const toastMessage = buildSwitchedLanguageToast(code);
    if (languageToastTimerRef.current !== null) {
      window.clearTimeout(languageToastTimerRef.current);
    }
    setLanguageSwitchToast(toastMessage);
    languageToastTimerRef.current = window.setTimeout(() => {
      languageToastTimerRef.current = null;
      setLanguageSwitchToast(null);
    }, 5500);
  }, []);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = null;
      }
      if (languageToastTimerRef.current !== null) {
        window.clearTimeout(languageToastTimerRef.current);
        languageToastTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('saral-mode', saralMode);
    return () => {
      document.documentElement.classList.remove('saral-mode');
    };
  }, [saralMode]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = currentLanguage;
  }, [currentLanguage]);

  const resetSaralTurnFlow = useCallback(() => {
    saralPendingQueueRef.current = [];
    saralDeferredQueueRef.current = [];
    saralAwaitingWhatsAppRef.current = false;
    saralLastAskedFieldRef.current = undefined;
    setSaralPendingQueue([]);
    setSaralAwaitingWhatsApp(false);
  }, []);

  const resetEffortTracking = useCallback(() => {
    effortStartedAtRef.current = null;
    effortTapCountRef.current = 0;
    effortVoiceTurnsRef.current = 0;
    effortUsedTypingRef.current = false;
    readyEffortSnapshotRef.current = null;
    setEffortTapCount(0);
    setEffortVoiceTurns(0);
    setReadyEffortSnapshot(null);
  }, []);

  const startEffortIfNeeded = useCallback(() => {
    if (effortStartedAtRef.current === null) {
      effortStartedAtRef.current = Date.now();
    }
  }, []);

  const incrementEffortTap = useCallback(() => {
    effortTapCountRef.current += 1;
    setEffortTapCount(effortTapCountRef.current);
  }, []);

  const incrementEffortVoiceTurn = useCallback(() => {
    effortVoiceTurnsRef.current += 1;
    setEffortVoiceTurns(effortVoiceTurnsRef.current);
  }, []);

  const finalizeEffortOnReady = useCallback(
    (nextCase: CaseState, activeLang: LanguageCode): string | null => {
      if (!nextCase.ready || !nextCase.letter.trim()) return null;
      if (readyEffortSnapshotRef.current) return null;
      const startedAt = effortStartedAtRef.current ?? Date.now();
      effortStartedAtRef.current = startedAt;
      const snapshot = buildEffortSnapshot({
        durationMs: Math.max(0, Date.now() - startedAt),
        taps: effortTapCountRef.current,
        voiceTurns: effortVoiceTurnsRef.current,
        usedTyping: effortUsedTypingRef.current,
      });
      readyEffortSnapshotRef.current = snapshot;
      setReadyEffortSnapshot(snapshot);
      return buildEffortSavedSpokenSentence(activeLang, snapshot);
    },
    []
  );

  const composeReadySpeech = useCallback(
    (replyText: string, effortSpoken: string | null): string => {
      if (!effortSpoken) return replyText;
      const cleanReply = replyText.trim();
      if (!cleanReply || /^your letter is ready[.!]?$/i.test(cleanReply)) {
        return effortSpoken;
      }
      return `${effortSpoken} ${cleanReply}`;
    },
    []
  );

  const handleWorkspaceClickCapture = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (ignoreProgrammaticTapRef.current) return;
      const targetEl = event.target as HTMLElement | null;
      if (!targetEl) return;

      const clickedBtn = targetEl.closest('button');
      if (effortStartedAtRef.current === null) {
        const startsPetition =
          clickedBtn?.getAttribute('aria-label') === 'Start speaking' ||
          (clickedBtn?.getAttribute('aria-label') === 'Send message' &&
            !clickedBtn.disabled);
        if (!startsPetition) return;
        startEffortIfNeeded();
      }

      incrementEffortTap();
    },
    [incrementEffortTap, startEffortIfNeeded]
  );

  const scrollToWorkspace = () => {
    workspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToConversation = () => {
    conversationPanelRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const scrollToCaseFile = useCallback(() => {
    caseCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleHeroStartSpeaking = useCallback(() => {
    scrollToConversation();
    if (isSpeakingRef.current) {
      if (letterReaderControllerRef.current) {
        letterReaderControllerRef.current.stop();
        letterReaderControllerRef.current = null;
      } else {
        stopSpeaking();
      }
      isSpeakingRef.current = false;
      setIsSpeaking(false);
      setLetterReaderState(null);
    }
    if (!isRecordingRef.current && !isBusyRef.current) {
      startEffortIfNeeded();
      void startMicListeningRef.current();
    }
  }, [startEffortIfNeeded]);

  useEffect(() => {
    let active = true;
    fetchHealthCached().then((data) => {
      if (!active) return;
      setHealth(data);
      setHealthLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const clearDemoTimers = useCallback(() => {
    demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    demoTimersRef.current = [];
  }, []);

  const clearLetterEditTimer = useCallback(() => {
    if (letterEditTimerRef.current !== null) {
      window.clearTimeout(letterEditTimerRef.current);
      letterEditTimerRef.current = null;
    }
  }, []);

  const clearHandsFreeInactivityTimer = useCallback(() => {
    if (handsFreeInactivityTimerRef.current !== null) {
      window.clearTimeout(handsFreeInactivityTimerRef.current);
      handsFreeInactivityTimerRef.current = null;
    }
  }, []);

  const clearHandsFreeAutoListenTimer = useCallback(() => {
    if (handsFreeAutoListenTimerRef.current !== null) {
      window.clearTimeout(handsFreeAutoListenTimerRef.current);
      handsFreeAutoListenTimerRef.current = null;
    }
  }, []);

  const stopWakeListener = useCallback(() => {
    if (wakeTriggerTimerRef.current !== null) {
      window.clearTimeout(wakeTriggerTimerRef.current);
      wakeTriggerTimerRef.current = null;
    }
    if (wakeListenerRef.current) {
      wakeListenerRef.current.stop();
      wakeListenerRef.current = null;
    }
    setHandsFreeListening(false);
  }, []);

  const cancelActiveMicCapture = useCallback(() => {
    activeRecordingTokenRef.current += 1;
    if (browserRecRef.current) {
      const rec = browserRecRef.current;
      browserRecRef.current = null;
      rec.cancel();
    }
    if (recordingRef.current) {
      const rec = recordingRef.current;
      recordingRef.current = null;
      rec.cancel();
    }
    isRecordingRef.current = false;
    setIsRecording(false);
  }, []);

  const pauseHandsFreeLoop = useCallback(
    (statusMessage?: string, keepSpeaking = false) => {
      clearHandsFreeAutoListenTimer();
      clearHandsFreeInactivityTimer();
      cancelActiveMicCapture();
      if (!keepSpeaking) {
        stopSpeaking();
        isSpeakingRef.current = false;
        setIsSpeaking(false);
      }
      consecutiveNoSpeechTurnsRef.current = 0;
      handsFreeAwaitingReadyChoiceRef.current = false;
      if (handsFreeEnabledRef.current) {
        handsFreePausedRef.current = true;
        setHandsFreePaused(true);
      }
      if (statusMessage) {
        setStatusText(statusMessage);
      }
    },
    [
      cancelActiveMicCapture,
      clearHandsFreeAutoListenTimer,
      clearHandsFreeInactivityTimer,
    ]
  );

  const resetHandsFreeInactivityTimer = useCallback(() => {
    clearHandsFreeInactivityTimer();
    if (!handsFreeEnabledRef.current || handsFreePausedRef.current) return;
    handsFreeInactivityTimerRef.current = window.setTimeout(() => {
      handsFreeInactivityTimerRef.current = null;
      if (!handsFreeEnabledRef.current) return;
      pauseHandsFreeLoop("Paused, say 'Arzi' or tap to continue");
    }, HANDS_FREE_INACTIVITY_MS);
  }, [clearHandsFreeInactivityTimer, pauseHandsFreeLoop]);

  const scheduleHandsFreeAutoListen = useCallback(() => {
    clearHandsFreeAutoListenTimer();
    if (
      noisyRoomModeRef.current ||
      !handsFreeEnabledRef.current ||
      handsFreePausedRef.current ||
      isTabHiddenRef.current ||
      isBusyRef.current ||
      isSpeakingRef.current ||
      isRecordingRef.current ||
      isVoiceEditingRef.current
    ) {
      return;
    }
    // Wait 300ms after audio 'ended' event before reopening the mic
    handsFreeAutoListenTimerRef.current = window.setTimeout(() => {
      handsFreeAutoListenTimerRef.current = null;
      if (
        noisyRoomModeRef.current ||
        !handsFreeEnabledRef.current ||
        handsFreePausedRef.current ||
        isTabHiddenRef.current ||
        isBusyRef.current ||
        isSpeakingRef.current ||
        isRecordingRef.current ||
        isVoiceEditingRef.current
      ) {
        return;
      }
      void startMicListeningRef.current();
    }, 300);
  }, [clearHandsFreeAutoListenTimer]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibilityChange = () => {
      const hidden = document.hidden;
      isTabHiddenRef.current = hidden;
      setIsTabHidden(hidden);
      if (hidden) {
        stopWakeListener();
        if (handsFreeEnabledRef.current) {
          pauseHandsFreeLoop("Paused, say 'Arzi' or tap to continue");
        } else if (isRecordingRef.current) {
          cancelActiveMicCapture();
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [cancelActiveMicCapture, pauseHandsFreeLoop, stopWakeListener]);

  useEffect(() => {
    return () => {
      clearDemoTimers();
      clearLetterEditTimer();
      clearHandsFreeInactivityTimer();
      clearHandsFreeAutoListenTimer();
      stopWakeListener();
      cancelActiveMicCapture();
      stopSpeaking();
    };
  }, [
    cancelActiveMicCapture,
    clearDemoTimers,
    clearHandsFreeAutoListenTimer,
    clearHandsFreeInactivityTimer,
    clearLetterEditTimer,
    stopWakeListener,
  ]);

  const hasGemini = health.gemini;
  // Always try Gemini TTS (/api/tts) first unless /api/health explicitly confirmed no key.
  const canUseGeminiTts = hasGemini || !healthLoaded;

  const resetLetterReaderState = useCallback(() => {
    letterReaderControllerRef.current = null;
    setLetterReaderState(null);
    setAudioUnavailableNotice(null);
  }, []);

  const activeEngineLabel = useMemo(() => {
    if (settings.speechEngine === 'browser') {
      return 'Speech: Browser';
    }
    if (settings.speechEngine === 'gemini') {
      return 'Speech: Gemini';
    }
    return hasGemini ? 'Speech: Gemini' : 'Speech: Browser';
  }, [settings.speechEngine, hasGemini]);

  const dictionaryContext = useMemo(
    () =>
      buildDictionaryContext(
        caseState?.fields || [],
        caseState?.authority || ''
      ),
    [caseState]
  );

  const speakIfEnabled = useCallback(
    (
      text: string,
      lang: string,
      cacheKey?: string,
      options?: {
        autoListenAfter?: boolean;
        forceSpeak?: boolean;
        onFinished?: () => void;
      }
    ) => {
      const isSaral = saralModeRef.current;
      const inConversationMode =
        handsFreeEnabledRef.current && !handsFreePausedRef.current;
      const autoListenAfter = options?.autoListenAfter ?? true;
      const shouldSpeak =
        Boolean(options?.forceSpeak) ||
        isSaral ||
        inConversationMode ||
        settings.speakReplies;

      if (!shouldSpeak || !text.trim()) {
        options?.onFinished?.();
        if (autoListenAfter && inConversationMode && !isTabHiddenRef.current) {
          scheduleHandsFreeAutoListen();
        }
        return;
      }

      // Never listen while Arzi is speaking so the mic doesn't hear Arzi's voice
      clearHandsFreeAutoListenTimer();
      stopWakeListener();
      if (isRecordingRef.current) {
        cancelActiveMicCapture();
      }

      const langCode =
        bcp47ToLanguageCode(lang) || selectedLanguagesRef.current[0] || 'hi';
      const simplified = isSaral ? simplifySpeechForSaral(text, langCode) : text;
      const spokenText = prepareTextForSpeech(simplified, langCode) || simplified;
      letterReaderControllerRef.current = null;
      setLetterReaderState(null);
      isSpeakingRef.current = true;
      setIsSpeaking(true);
      speakWithGemini({
        text: spokenText,
        lang,
        cacheKey,
        useGemini: canUseGeminiTts,
        slow: isSaral,
        mode: 'chat',
        onEnd: () => {
          isSpeakingRef.current = false;
          setIsSpeaking(false);
          options?.onFinished?.();
          if (
            autoListenAfter &&
            handsFreeEnabledRef.current &&
            !handsFreePausedRef.current &&
            !isTabHiddenRef.current
          ) {
            scheduleHandsFreeAutoListen();
          }
        },
      });
    },
    [
      canUseGeminiTts,
      cancelActiveMicCapture,
      clearHandsFreeAutoListenTimer,
      scheduleHandsFreeAutoListen,
      settings.speakReplies,
      stopWakeListener,
    ]
  );

  const speakOneMoment = useCallback(
    (langCode: LanguageCode) => {
      const cue = getOneMomentSpokenMessage(langCode);
      speakIfEnabled(cue.text, cue.lang, `one-moment:${cue.lang}`, {
        autoListenAfter: false,
      });
    },
    [speakIfEnabled]
  );

  const speakRetryPrompt = useCallback(() => {
    const retryPrompt = getRetrySpokenMessage(selectedLanguagesRef.current);
    const isSaral = saralModeRef.current;
    const langCode =
      bcp47ToLanguageCode(retryPrompt.lang) ||
      selectedLanguagesRef.current[0] ||
      'hi';
    const spokenText = isSaral
      ? simplifySpeechForSaral(retryPrompt.text, langCode)
      : retryPrompt.text;
    clearHandsFreeAutoListenTimer();
    letterReaderControllerRef.current = null;
    setLetterReaderState(null);
    isSpeakingRef.current = true;
    setIsSpeaking(true);
    speakWithGemini({
      text: spokenText,
      lang: retryPrompt.lang,
      cacheKey: `retry:${retryPrompt.lang}`,
      useGemini: canUseGeminiTts,
      slow: isSaral,
      mode: 'chat',
      onEnd: () => {
        isSpeakingRef.current = false;
        setIsSpeaking(false);
      },
    });
    return { ...retryPrompt, text: spokenText };
  }, [canUseGeminiTts, clearHandsFreeAutoListenTimer]);

  const callGeminiTranscribe = useCallback(
    async (audioBase64: string): Promise<string> => {
      const langNames = selectedLanguages.map(
        (code) => LANGUAGE_OPTIONS_BY_CODE.get(code)?.name || code
      );
      const res = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'transcribe',
          audio: audioBase64,
          languages: langNames,
          vocabularyHints: dictionaryContext,
          model: settings.geminiModel,
        }),
      });

      let data: Record<string, unknown> = {};
      try {
        data = await res.json();
      } catch {
        throw new Error('transcribe_failed');
      }

      if (!res.ok) {
        throw new Error('transcribe_failed');
      }

      if (!data?.text || !String(data.text).trim()) {
        throw new Error('transcribe_empty');
      }
      return String(data.text).trim();
    },
    [dictionaryContext, selectedLanguages, settings.geminiModel]
  );

  const switchToTypingFallback = useCallback((message: string) => {
    if (saralModeRef.current) {
      setFallbackNotice(
        'Microphone is not available right now. Please allow microphone access, or turn off Saral mode to type.'
      );
      setShowTemplateFallback(false);
      setStatusText('Tap the big red microphone button and speak clearly');
      return;
    }
    setFallbackNotice(message);
    setShowTemplateFallback(false);
    setStatusText('Switched to typing box — type your problem below');
    setFocusTypingSignal((n) => n + 1);
  }, []);

  const respondPoliteOffTopic = useCallback(
    (
      langCode: LanguageCode,
      isSilence: boolean,
      userText?: string,
      existingUserId?: string,
      inputSource: 'voice' | 'text' = 'voice'
    ) => {
      const isSaral = saralModeRef.current;
      const reply = isSaral
        ? getSaralOffTopicReply(langCode, isSilence)
        : getOffTopicReply(langCode, isSilence, inputSource);
      const replyId = createId('arzi-guide');
      setFallbackNotice(null);
      setShowTemplateFallback(false);
      setMessages((prev) => {
        const cleaned = existingUserId
          ? prev.filter((m) => m.id !== existingUserId)
          : prev;
        const next: ChatMessage[] = [...cleaned];
        if (userText) {
          next.push({
            id: existingUserId || createId('user'),
            role: 'user',
            text: userText,
            status: 'sent',
            inputSource,
          });
        }
        next.push({
          id: replyId,
          role: 'assistant',
          text: reply.text,
          language: reply.lang,
          status: 'sent',
        });
        return next;
      });
      setStatusText('Ready to listen');
      speakIfEnabled(
        reply.text,
        reply.lang,
        `guide:${isSaral ? 'saral:' : ''}${isSilence ? 'silence' : 'offtopic'}:${inputSource}:${reply.lang}`,
        { forceSpeak: true, autoListenAfter: true }
      );
    },
    [speakIfEnabled]
  );

  const handleDiscardedNoiseTurn = useCallback(
    (pendingVoiceId?: string, speakMismatchPrompt = false) => {
      const currentLang: LanguageCode = selectedLanguagesRef.current[0] || 'hi';
      const replyBcp47 =
        LANGUAGE_OPTIONS_BY_CODE.get(currentLang)?.bcp47 || 'hi-IN';

      if (pendingVoiceId) {
        setMessages((prev) => prev.filter((m) => m.id !== pendingVoiceId));
      }

      consecutiveNoiseTurnsRef.current += 1;

      // After 3 noise-only turns in a row, suggest Noisy room mode aloud
      if (
        consecutiveNoiseTurnsRef.current >= NOISY_ROOM_SUGGESTION_THRESHOLD &&
        !noisyRoomModeRef.current
      ) {
        consecutiveNoiseTurnsRef.current = 0;
        const suggestion = getNoisyRoomSuggestionPrompt(currentLang);
        setFallbackNotice(suggestion);
        setShowTemplateFallback(false);
        setStatusText(suggestion);
        speakIfEnabled(
          suggestion,
          replyBcp47,
          `noisy-room-suggest:${currentLang}`,
          {
            forceSpeak: true,
            autoListenAfter:
              handsFreeEnabledRef.current && !handsFreePausedRef.current,
          }
        );
        return;
      }

      if (speakMismatchPrompt) {
        const repeatPrompt = getNoisyRepeatPrompt(currentLang);
        const replyId = createId('arzi-noisy');
        setMessages((prev) => [
          ...prev,
          {
            id: replyId,
            role: 'assistant',
            text: repeatPrompt,
            language: replyBcp47,
            status: 'sent',
          },
        ]);
        setStatusText(repeatPrompt);
        speakIfEnabled(
          repeatPrompt,
          replyBcp47,
          `noisy-repeat:${currentLang}`,
          { forceSpeak: true, autoListenAfter: true }
        );
        return;
      }

      // Discarded filler / short burst / empty / low-confidence noise:
      // never send to Gemini and never mutate petition state or language.
      if (handsFreeEnabledRef.current && !handsFreePausedRef.current) {
        consecutiveNoSpeechTurnsRef.current += 1;
        if (consecutiveNoSpeechTurnsRef.current >= 2) {
          pauseHandsFreeLoop("Paused, say 'Arzi' or tap to continue");
          return;
        }
        scheduleHandsFreeAutoListen();
        return;
      }

      setStatusText(
        noisyRoomModeRef.current
          ? getHoldToTalkLabel(currentLang, false)
          : 'Ready to listen'
      );
    },
    [pauseHandsFreeLoop, scheduleHandsFreeAutoListen, speakIfEnabled]
  );

  const applySaralTurnResult = useCallback(
    (
      normalized: NormalizedTurnResult,
      priorCase: CaseState | null,
      activeLanguages: LanguageCode[],
      todayDate: string
    ): { caseState: CaseState; replyText: string; replyLanguage: string } => {
      const primaryLang: LanguageCode =
        bcp47ToLanguageCode(normalized.replyLanguage) ||
        activeLanguages[0] ||
        'hi';
      const baseFields = priorCase?.fields || [];
      const extracted = extractSaralConfirmationItems(
        baseFields,
        normalized.caseState.fields,
        normalized.caseState.doc_type,
        saralLastAskedFieldRef.current
      );

      // Combine newly extracted pending confirmations with any deferred pending items from a prior rejection
      const existingDeferred = saralDeferredQueueRef.current.filter(
        (item) =>
          !extracted.pendingItems.some((p) => p.fieldKey === item.fieldKey)
      );
      saralDeferredQueueRef.current = [];
      const combinedQueue = [...extracted.pendingItems, ...existingDeferred];

      const snapshot = buildSaralCaseSnapshot({
        docType: normalized.caseState.doc_type,
        existingFields: baseFields,
        fieldsToCommit: extracted.immediateFields,
        selectedLanguages: [primaryLang],
        todayDate,
        aiAuthority: normalized.caseState.authority,
      });

      if (combinedQueue.length > 0) {
        saralPendingQueueRef.current = combinedQueue;
        setSaralPendingQueue(combinedQueue);
        saralAwaitingWhatsAppRef.current = false;
        setSaralAwaitingWhatsApp(false);
        saralLastAskedFieldRef.current = undefined;

        const first = combinedQueue[0];
        const confirmPrompt = buildSaralConfirmationPrompt({
          fieldKey: first.fieldKey,
          label: first.label,
          value: first.displayValue,
          lang: primaryLang,
        });
        return {
          caseState: snapshot.caseState,
          replyText: simplifySpeechForSaral(confirmPrompt, primaryLang),
          replyLanguage: snapshot.caseState.reply_language,
        };
      }

      saralPendingQueueRef.current = [];
      setSaralPendingQueue([]);

      if (snapshot.caseState.ready) {
        saralLastAskedFieldRef.current = undefined;
        saralAwaitingWhatsAppRef.current = true;
        setSaralAwaitingWhatsApp(true);
        return {
          caseState: snapshot.caseState,
          replyText: buildSaralReadySpeechAndReply(snapshot.caseState, primaryLang),
          replyLanguage: snapshot.caseState.reply_language,
        };
      }

      saralAwaitingWhatsAppRef.current = false;
      setSaralAwaitingWhatsApp(false);
      saralLastAskedFieldRef.current = snapshot.nextMissingSpec;
      const singleQuestion = snapshot.nextMissingSpec
        ? getSaralFieldQuestion(snapshot.nextMissingSpec, primaryLang)
        : simplifySpeechForSaral(normalized.replyText, primaryLang);

      return {
        caseState: snapshot.caseState,
        replyText: singleQuestion,
        replyLanguage: snapshot.caseState.reply_language,
      };
    },
    []
  );

  const transcribeRecordedAudio = useCallback(
    async (audioBase64: string): Promise<string> => {
      setStatusText('Transcribing speech with Gemini…');
      try {
        return await callGeminiTranscribe(audioBase64);
      } catch (err) {
        // Silence / empty audio should trigger polite redirection immediately without retrying
        if (err instanceof Error && err.message === 'transcribe_empty') {
          return '';
        }
        const retryPrompt = speakRetryPrompt();
        setStatusText(retryPrompt.text);
        await waitMs(300);
        try {
          return await callGeminiTranscribe(audioBase64);
        } catch (retryErr) {
          if (retryErr instanceof Error && retryErr.message === 'transcribe_empty') {
            return '';
          }
          throw retryErr;
        }
      }
    },
    [callGeminiTranscribe, speakRetryPrompt]
  );

  const translateLetterWithGemini = useCallback(
    async (params: {
      letter: string;
      targetLang: LanguageCode;
      fields?: CaseState['fields'];
      userMessages?: string[];
      docType?: DocType;
      todayDate?: string;
    }): Promise<string | null> => {
      const meta = getLetterLanguageMeta(params.targetLang);
      const localizedTargetDate = formatLocalizedDate(
        params.todayDate || new Date(),
        params.targetLang
      );
      const res = await fetch('/api/gemini', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'translate_letter',
          model: settings.geminiModel,
          letter: params.letter,
          targetLanguageCode: params.targetLang,
          targetLanguage: meta.name,
          targetScript: meta.scriptName,
          fields: params.fields || [],
          userMessages: params.userMessages || [],
          docType: params.docType || '',
          todayDate: localizedTargetDate,
        }),
      });
      const data = await res.json();
      if (
        res.ok &&
        typeof data?.letter === 'string' &&
        data.letter.trim().length > 20
      ) {
        return localizeDateInLetter(
          data.letter.trim(),
          params.targetLang,
          params.todayDate || new Date()
        );
      }
      return null;
    },
    [settings.geminiModel]
  );

  const runGeminiThink = useCallback(
    async (
      userMessage: ChatMessage,
      priorMessages: ChatMessage[],
      currentCaseState: CaseState | null,
      pendingAssistantId: string,
      preserveAuthority = false,
      activeLanguages: LanguageCode[] = selectedLanguages
    ) => {
      setStatusText('Writing your letter…');
      const todayDate = formatIndianDate(new Date());

      const conversationPayload = [
        ...priorMessages.filter((m) => !m.isOptimistic && m.status !== 'error'),
        userMessage,
      ].map((m) => ({
        role: m.role,
        text: m.text,
      }));

      const allUserTextsForLang = [
        ...priorMessages
          .filter((m) => m.role === 'user' && !m.isOptimistic && m.status !== 'error')
          .map((m) => m.text),
        userMessage.text,
      ];

      const preTurnLetterLang: LanguageCode =
        manualLetterLangRef.current ||
        (settings.letterLanguage !== 'auto' &&
        settings.letterLanguage !== 'speaker' &&
        isLanguageCode(settings.letterLanguage)
          ? settings.letterLanguage
          : resolveDefaultLetterLanguage({
              docType: currentCaseState?.doc_type,
              authority: currentCaseState?.authority,
              fields: currentCaseState?.fields,
              spokenLanguage: activeLanguages[0] || 'en',
              userTexts: allUserTextsForLang,
            }));
      const preTurnLetterMeta = getLetterLanguageMeta(preTurnLetterLang);

      // Compute deterministic petition type × state routing before calling Gemini
      // so the AI addresses the letter to the exact state officer, department, level, and Through: channel.
      const preDocType: DocType =
        currentCaseState?.doc_type || detectDocTypeFromText(userMessage.text);
      const preExtracted = extractOfflineFieldsFromUtterance(
        userMessage.text,
        preDocType,
        currentCaseState?.fields || []
      );
      const preFields = [...(currentCaseState?.fields || []), ...preExtracted];
      const preRouting = resolveOfficeRouting(
        preDocType,
        preFields,
        allUserTextsForLang
      );
      const routingGuidance = preserveAuthority
        ? null
        : {
            mode: preRouting.mode,
            routingLabel: preRouting.routingLabel,
            stateName: preRouting.stateName || null,
            officerDesignation: preRouting.officerDesignation,
            departmentName: preRouting.departmentName,
            officeLevel: preRouting.officeLevel,
            formattedToBlock: preRouting.formattedToBlock,
            throughChannel: preRouting.throughChannel,
            needsSubDistrict: preRouting.needsSubDistrict,
            subDistrictTerm: preRouting.subDistrictTerm,
            hasSubDistrict: hasSubDistrictValue(preFields),
            reason: preRouting.reason,
          };

      const controller = new AbortController();
      const timeoutId = window.setTimeout(
        () => controller.abort(),
        AI_THINK_TIMEOUT_MS
      );

      let res: Response;
      try {
        res = await fetch('/api/gemini', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            mode: 'think',
            model: settings.geminiModel,
            letterLanguage: preTurnLetterLang,
            targetLetterLanguageName: preTurnLetterMeta.name,
            targetLetterScript: preTurnLetterMeta.scriptName,
            selectedLanguages: activeLanguages,
            saralMode: saralModeRef.current,
            todayDate: formatLocalizedDate(new Date(), preTurnLetterLang),
            currentCase: currentCaseState,
            routingGuidance,
            messages: conversationPayload,
          }),
        });
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          throw new Error('think_timeout');
        }
        throw err;
      } finally {
        window.clearTimeout(timeoutId);
      }

      let data: Record<string, unknown>;
      try {
        data = await res.json();
      } catch {
        throw new Error('think_unreadable');
      }

      if (!res.ok) {
        throw new Error('think_failed');
      }

      if (typeof data?.reply_to_user !== 'string' || !data.reply_to_user.trim()) {
        throw new Error('think_incomplete');
      }

      // Respect Language Lock & noise guard: never silently switch languages when locked,
      // never run language detection on messages shorter than 4 words, and ignore low-confidence voice turns.
      let effectiveLanguages: LanguageCode[] = activeLanguages;
      const userWordCount = countWords(userMessage.text);
      if (
        !languageLockedRef.current &&
        !lastTurnLowConfidenceRef.current &&
        userWordCount >= 4
      ) {
        const detectedObj = detectLanguageWithConfidence(userMessage.text);
        const aiLangCode = bcp47ToLanguageCode(
          typeof data.reply_language === 'string' ? data.reply_language : null
        );
        const resolvedLangCode = detectedObj?.lang || aiLangCode;
        if (resolvedLangCode) {
          effectiveLanguages = [resolvedLangCode];
          if (resolvedLangCode !== activeLanguages[0]) {
            setSelectedLanguages([resolvedLangCode]);
            showLanguageToast(resolvedLangCode);
          }
          if (
            (detectedObj &&
              detectedObj.wordCount >= 6 &&
              detectedObj.confidence === 'high') ||
            (!detectedObj && userWordCount >= 6 && Boolean(aiLangCode))
          ) {
            languageLockedRef.current = true;
            setLanguageLocked(true);
            otherLangStreakRef.current = { lang: null, count: 0 };
          }
        }
      }

      const aiLetter = typeof data.letter === 'string' ? data.letter.trim() : '';
      const aiFields = Array.isArray(data.fields)
        ? (data.fields as CaseState['fields'])
        : [];

      // If Gemini politely redirected an off-topic message (no active case, no fields, no letter), keep its reply without creating a bogus case
      if (!currentCaseState && !aiLetter && aiFields.length === 0) {
        const replyLang =
          typeof data.reply_language === 'string' && data.reply_language.trim()
            ? data.reply_language.trim()
            : LANGUAGE_OPTIONS_BY_CODE.get(effectiveLanguages[0])?.bcp47 || 'hi-IN';
        const assistantMsg: ChatMessage = {
          id: createId('arzi-guide'),
          role: 'assistant',
          text: data.reply_to_user.trim(),
          language: replyLang,
          status: 'sent',
        };
        setMessages((prev) =>
          prev.map((m) => {
            if (m.id === userMessage.id) {
              return { ...m, isOptimistic: false, status: 'sent' };
            }
            if (m.id === pendingAssistantId) {
              return assistantMsg;
            }
            return m;
          })
        );
        setFallbackNotice(null);
        setShowTemplateFallback(false);
        setStatusText('Ready to listen');
        isBusyRef.current = false;
        setIsBusy(false);
        speakIfEnabled(assistantMsg.text, replyLang, assistantMsg.id);
        return;
      }

      const priorUserTexts = priorMessages
        .filter((m) => m.role === 'user' && !m.isOptimistic && m.status !== 'error')
        .map((m) => m.text);

      const normalized = buildValidatedCaseTurn({
        latestUserUtterance: userMessage.text,
        priorCase: currentCaseState,
        selectedLanguages: effectiveLanguages,
        todayDate,
        userMessages: priorUserTexts,
        preserveAuthority,
        letterLanguage: preTurnLetterLang,
        aiResult: {
          doc_type: data.doc_type as DocType | undefined,
          authority:
            typeof data.authority === 'string' ? data.authority : undefined,
          fields: aiFields,
          letter: aiLetter,
          reply_to_user: data.reply_to_user,
          reply_language:
            typeof data.reply_language === 'string'
              ? data.reply_language
              : undefined,
          summary_spoken:
            typeof data.summary_spoken === 'string'
              ? data.summary_spoken
              : undefined,
        },
      });

      const saralApplied = saralModeRef.current
        ? applySaralTurnResult(
            normalized,
            currentCaseState,
            effectiveLanguages,
            todayDate
          )
        : null;

      const baseUpdatedCase = saralApplied ? saralApplied.caseState : normalized.caseState;
      const postTurnLetterLang: LanguageCode =
        manualLetterLangRef.current ||
        (settings.letterLanguage !== 'auto' &&
        settings.letterLanguage !== 'speaker' &&
        isLanguageCode(settings.letterLanguage)
          ? settings.letterLanguage
          : resolveDefaultLetterLanguage({
              docType: baseUpdatedCase.doc_type,
              authority: baseUpdatedCase.authority,
              fields: baseUpdatedCase.fields,
              spokenLanguage: effectiveLanguages[0] || 'hi',
              userTexts: allUserTextsForLang,
            }));

      let finalLetter = baseUpdatedCase.letter;
      let finalLetterLang: LanguageCode =
        baseUpdatedCase.letterSource === 'template' ? 'en' : preTurnLetterLang;
      let isOfflineEnglishFallback = false;

      if (finalLetter.trim() && finalLetterLang !== postTurnLetterLang) {
        try {
          const translated = await translateLetterWithGemini({
            letter: finalLetter,
            targetLang: postTurnLetterLang,
            fields: baseUpdatedCase.fields,
            userMessages: allUserTextsForLang,
            docType: baseUpdatedCase.doc_type,
            todayDate: formatLocalizedDate(new Date(), postTurnLetterLang),
          });
          if (translated) {
            finalLetter = translated;
            finalLetterLang = postTurnLetterLang;
          } else if (baseUpdatedCase.letterSource === 'template') {
            isOfflineEnglishFallback = true;
          }
        } catch {
          if (baseUpdatedCase.letterSource === 'template') {
            isOfflineEnglishFallback = true;
          }
        }
      }

      if (finalLetter.trim()) {
        finalLetter = localizeDateInLetter(finalLetter, finalLetterLang, new Date());
      }

      const updatedCase: CaseState = {
        ...baseUpdatedCase,
        letter: finalLetter,
        letterLanguage: finalLetterLang,
        isOfflineEnglishFallback,
      };
      const replyText = saralApplied ? saralApplied.replyText : normalized.replyText;
      const replyLang = saralApplied ? saralApplied.replyLanguage : normalized.replyLanguage;
      const activeLangForEffort =
        bcp47ToLanguageCode(replyLang) || effectiveLanguages[0] || 'hi';
      const effortSpoken = !currentCaseState?.ready
        ? finalizeEffortOnReady(updatedCase, activeLangForEffort)
        : null;

      clearLetterEditTimer();
      lastCommittedLetterRef.current = updatedCase.letter;
      setCaseState(updatedCase);

      const assistantMsg: ChatMessage = {
        id: createId('arzi'),
        role: 'assistant',
        text: replyText,
        language: replyLang,
        status: 'sent',
      };

      setMessages((prev) =>
        prev.map((m) => {
          if (m.id === userMessage.id) {
            return { ...m, isOptimistic: false, status: 'sent' };
          }
          if (m.id === pendingAssistantId) {
            return assistantMsg;
          }
          return m;
        })
      );
      setFallbackNotice(null);
      setShowTemplateFallback(false);
      setStatusText('Ready to listen');

      const justBecameReady = Boolean(updatedCase.ready && !currentCaseState?.ready);
      const inConversationMode =
        handsFreeEnabledRef.current && !handsFreePausedRef.current;
      let spokenReply = saralModeRef.current
        ? replyText
        : composeReadySpeech(replyText, effortSpoken);

      if (justBecameReady && inConversationMode) {
        const shortSummary =
          updatedCase.summary_spoken?.trim() ||
          buildLocalizedPlainSummary(updatedCase, activeLangForEffort);
        const readyQuestion = getReadyLetterActionPrompt(activeLangForEffort);
        spokenReply = `${shortSummary} ${readyQuestion}`.trim();
        handsFreeAwaitingReadyChoiceRef.current = true;
      }

      isBusyRef.current = false;
      setIsBusy(false);
      speakIfEnabled(spokenReply, replyLang, assistantMsg.id, {
        autoListenAfter: true,
      });
    },
    [
      applySaralTurnResult,
      clearLetterEditTimer,
      composeReadySpeech,
      finalizeEffortOnReady,
      selectedLanguages,
      settings.geminiModel,
      settings.letterLanguage,
      showLanguageToast,
      speakIfEnabled,
      translateLetterWithGemini,
    ]
  );

  const handleUserUtterance = useCallback(
    async (
      spokenText: string,
      existingOptimisticUserId?: string,
      inputSource: 'voice' | 'text' = 'text',
      voiceMeta?: {
        confidence?: number | null;
        durationMs?: number | null;
        confirmed?: boolean;
      }
    ) => {
      const cleanText = spokenText.trim();
      if (!cleanText) {
        if (inputSource === 'voice') {
          handleDiscardedNoiseTurn(existingOptimisticUserId, false);
        } else {
          respondPoliteOffTopic(
            selectedLanguages[0] || 'hi',
            true,
            undefined,
            existingOptimisticUserId,
            inputSource
          );
        }
        return;
      }

      // 1. Handle pending language switch confirmation ("Should I switch to Tamil?")
      if (pendingLanguageSwitchRef.current) {
        const proposedLang = pendingLanguageSwitchRef.current;
        const yn = parseVoiceYesNo(cleanText);
        if (yn) {
          pendingLanguageSwitchRef.current = null;
          otherLangStreakRef.current = { lang: null, count: 0 };
          consecutiveNoiseTurnsRef.current = 0;
          const userMsgId = existingOptimisticUserId || createId('user-lang-yn');
          const replyMsgId = createId('arzi-lang-yn');
          if (yn === 'yes') {
            setSelectedLanguages([proposedLang]);
            languageLockedRef.current = true;
            setLanguageLocked(true);
            showLanguageToast(proposedLang);
            const replyText = buildLanguageSwitchedReply(proposedLang);
            const replyBcp47 =
              LANGUAGE_OPTIONS_BY_CODE.get(proposedLang)?.bcp47 || 'en-IN';
            setMessages((prev) => {
              const withoutOld = prev.filter((m) => m.id !== userMsgId);
              return [
                ...withoutOld,
                {
                  id: userMsgId,
                  role: 'user',
                  text: cleanText,
                  status: 'sent',
                  inputSource,
                },
                {
                  id: replyMsgId,
                  role: 'assistant',
                  text: replyText,
                  language: replyBcp47,
                  status: 'sent',
                },
              ];
            });
            setStatusText('Ready to listen');
            speakIfEnabled(replyText, replyBcp47, replyMsgId);
            return;
          }
          // User said "no" -> keep current locked language
          const keepLang: LanguageCode = selectedLanguages[0] || 'hi';
          const keepBcp47 =
            LANGUAGE_OPTIONS_BY_CODE.get(keepLang)?.bcp47 || 'hi-IN';
          const keepReply = buildLanguageSwitchedReply(keepLang);
          setMessages((prev) => {
            const withoutOld = prev.filter((m) => m.id !== userMsgId);
            return [
              ...withoutOld,
              {
                id: userMsgId,
                role: 'user',
                text: cleanText,
                status: 'sent',
                inputSource,
              },
              {
                id: replyMsgId,
                role: 'assistant',
                text: keepReply,
                language: keepBcp47,
                status: 'sent',
              },
            ];
          });
          setStatusText('Ready to listen');
          speakIfEnabled(keepReply, keepBcp47, replyMsgId);
          return;
        }
        // User answered with something else instead of yes/no -> clear pending switch prompt and continue
        pendingLanguageSwitchRef.current = null;
      }

      // 2. Handle pending voice repeat-back confirmation ("I heard ration card number ..., is that right?")
      if (pendingVoiceConfirmRef.current && !voiceMeta?.confirmed) {
        const pendingDetail = pendingVoiceConfirmRef.current;
        const yn = parseVoiceYesNo(cleanText);
        if (yn) {
          pendingVoiceConfirmRef.current = null;
          consecutiveNoiseTurnsRef.current = 0;
          if (yn === 'yes') {
            if (existingOptimisticUserId) {
              setMessages((prev) =>
                prev.filter((m) => m.id !== existingOptimisticUserId)
              );
            }
            await handleUserUtterance(
              pendingDetail.originalTranscript,
              undefined,
              'voice',
              { confirmed: true }
            );
            return;
          }
          const currentLang: LanguageCode = selectedLanguages[0] || 'hi';
          const replyBcp47 =
            LANGUAGE_OPTIONS_BY_CODE.get(currentLang)?.bcp47 || 'hi-IN';
          const retryText = getVoiceRetryDetailPrompt(pendingDetail, currentLang);
          const userMsgId = existingOptimisticUserId || createId('user-confirm-no');
          const replyMsgId = createId('arzi-confirm-retry');
          setMessages((prev) => {
            const withoutOld = prev.filter((m) => m.id !== userMsgId);
            return [
              ...withoutOld,
              {
                id: userMsgId,
                role: 'user',
                text: cleanText,
                status: 'sent',
                inputSource,
              },
              {
                id: replyMsgId,
                role: 'assistant',
                text: retryText,
                language: replyBcp47,
                status: 'sent',
              },
            ];
          });
          setStatusText('Ready to listen');
          speakIfEnabled(retryText, replyBcp47, replyMsgId);
          return;
        }
        // User spoke a fresh correction directly -> clear pending detail and process new text
        pendingVoiceConfirmRef.current = null;
      }

      // Handle Saral mode yes/no confirmations BEFORE language switching and off-topic checks
      // so answers like "aamaam", "haan", "ha", "ho", "nahi", "illa" work in any active language.
      const triggerClickWithoutTap = (el: HTMLElement | null) => {
        if (!el) return;
        ignoreProgrammaticTapRef.current = true;
        try {
          el.click();
        } finally {
          ignoreProgrammaticTapRef.current = false;
        }
      };

      if (saralModeRef.current && saralAwaitingWhatsAppRef.current && caseState?.ready) {
        const currentLang: LanguageCode = selectedLanguages[0] || 'hi';
        const replyLangBcp47 =
          LANGUAGE_OPTIONS_BY_CODE.get(currentLang)?.bcp47 || 'hi-IN';
        const yn = parseYesNoAnswer(cleanText);
        if (yn) {
          startEffortIfNeeded();
          if (inputSource === 'voice') {
            incrementEffortVoiceTurn();
          } else {
            effortUsedTypingRef.current = true;
          }
          saralAwaitingWhatsAppRef.current = false;
          setSaralAwaitingWhatsApp(false);
          const userMsgId = existingOptimisticUserId || createId('user-saral-wa');
          const replyMsgId = createId('arzi-saral-wa');

          if (yn.answer === 'yes') {
            setMessages((prev) => {
              const withoutOld = prev.filter((m) => m.id !== userMsgId);
              return [
                ...withoutOld,
                {
                  id: userMsgId,
                  role: 'user',
                  text: cleanText,
                  status: 'sent',
                  inputSource,
                },
              ];
            });
            const btn = document.querySelector(
              '[data-testid="whatsapp-letter-btn"]'
            ) as HTMLElement | null;
            triggerClickWithoutTap(btn);
            if (!btn) {
              const fallbackWaReply = getSaralWhatsAppOpeningReply(currentLang);
              setMessages((prev) => [
                ...prev,
                {
                  id: replyMsgId,
                  role: 'assistant',
                  text: fallbackWaReply,
                  language: replyLangBcp47,
                  status: 'sent',
                },
              ]);
              speakIfEnabled(fallbackWaReply, replyLangBcp47, replyMsgId);
            }
            return;
          }

          const replyText = getSaralWhatsAppDeclinedReply(currentLang);
          setMessages((prev) => {
            const withoutOld = prev.filter((m) => m.id !== userMsgId);
            return [
              ...withoutOld,
              {
                id: userMsgId,
                role: 'user',
                text: cleanText,
                status: 'sent',
                inputSource,
              },
              {
                id: replyMsgId,
                role: 'assistant',
                text: replyText,
                language: replyLangBcp47,
                status: 'sent',
              },
            ];
          });
          setStatusText('Ready to listen');
          speakIfEnabled(replyText, replyLangBcp47, replyMsgId);
          return;
        }
      }

      if (saralModeRef.current && saralPendingQueueRef.current.length > 0) {
        const currentLang: LanguageCode = selectedLanguages[0] || 'hi';
        const replyLangBcp47 =
          LANGUAGE_OPTIONS_BY_CODE.get(currentLang)?.bcp47 || 'hi-IN';
        const [currentPending, ...restQueue] = saralPendingQueueRef.current;
        const yn = parseYesNoAnswer(cleanText);

        startEffortIfNeeded();
        if (inputSource === 'voice') {
          incrementEffortVoiceTurn();
        } else {
          effortUsedTypingRef.current = true;
        }

        const userMsgId = existingOptimisticUserId || createId('user-saral-yn');
        const replyMsgId = createId('arzi-saral-yn');
        const todayDate = formatIndianDate(new Date());
        const docType: DocType = caseState?.doc_type || 'public_grievance';

        if (!yn) {
          const repeatPrompt = buildSaralRepeatYesNoPrompt(
            currentPending,
            currentLang
          );
          setMessages((prev) => {
            const withoutOld = prev.filter((m) => m.id !== userMsgId);
            return [
              ...withoutOld,
              {
                id: userMsgId,
                role: 'user',
                text: cleanText,
                status: 'sent',
                inputSource,
              },
              {
                id: replyMsgId,
                role: 'assistant',
                text: repeatPrompt,
                language: replyLangBcp47,
                status: 'sent',
              },
            ];
          });
          setStatusText('Waiting for yes or no');
          speakIfEnabled(repeatPrompt, replyLangBcp47, replyMsgId);
          return;
        }

        if (yn.answer === 'yes') {
          const committed = buildSaralCaseSnapshot({
            docType,
            existingFields: caseState?.fields || [],
            fieldsToCommit: currentPending.candidateFields,
            selectedLanguages: [currentLang],
            todayDate,
            aiAuthority: caseState?.authority,
          });
          clearLetterEditTimer();
          lastCommittedLetterRef.current = committed.caseState.letter;
          setCaseState(committed.caseState);

          let replyText = '';
          if (restQueue.length > 0) {
            saralPendingQueueRef.current = restQueue;
            setSaralPendingQueue(restQueue);
            const nextPending = restQueue[0];
            replyText = buildSaralConfirmationPrompt({
              fieldKey: nextPending.fieldKey,
              label: nextPending.label,
              value: nextPending.displayValue,
              lang: currentLang,
            });
          } else {
            saralPendingQueueRef.current = [];
            setSaralPendingQueue([]);
            if (committed.caseState.ready) {
              finalizeEffortOnReady(committed.caseState, currentLang);
              saralLastAskedFieldRef.current = undefined;
              saralAwaitingWhatsAppRef.current = true;
              setSaralAwaitingWhatsApp(true);
              replyText = buildSaralReadySpeechAndReply(
                committed.caseState,
                currentLang
              );
            } else {
              saralLastAskedFieldRef.current = committed.nextMissingSpec;
              replyText = committed.nextMissingSpec
                ? getSaralFieldQuestion(committed.nextMissingSpec, currentLang)
                : '';
            }
          }

          const finalReply = simplifySpeechForSaral(replyText, currentLang);
          setMessages((prev) => {
            const withoutOld = prev.filter((m) => m.id !== userMsgId);
            return [
              ...withoutOld,
              {
                id: userMsgId,
                role: 'user',
                text: cleanText,
                status: 'sent',
                inputSource,
              },
              {
                id: replyMsgId,
                role: 'assistant',
                text: finalReply,
                language: committed.caseState.reply_language,
                status: 'sent',
              },
            ];
          });
          setStatusText('Ready to listen');
          speakIfEnabled(finalReply, committed.caseState.reply_language, replyMsgId);
          return;
        }

        // yn.answer === 'no'
        const rule =
          OFFICE_ROUTING_TABLE[docType] || OFFICE_ROUTING_TABLE.public_grievance;
        const matchedSpec = rule.requiredFields.find(
          (r) => r.key === currentPending.fieldKey
        );

        let replyText = '';
        if (yn.remainder) {
          const replacementExtracted = extractOfflineFieldsFromUtterance(
            yn.remainder,
            docType,
            caseState?.fields || [],
            matchedSpec
          );
          const candidateFields =
            replacementExtracted.length > 0
              ? replacementExtracted
              : currentPending.candidateFields.length === 1
                ? [
                    {
                      label: currentPending.candidateFields[0].label,
                      value: yn.remainder,
                    },
                  ]
                : [
                    {
                      label: currentPending.label,
                      value: yn.remainder,
                    },
                  ];
          const replacementItem: SaralPendingConfirmation = {
            fieldKey: currentPending.fieldKey,
            label:
              candidateFields.length === 1
                ? candidateFields[0].label
                : currentPending.label,
            displayValue: candidateFields.map((f) => f.value).join(', '),
            candidateFields,
          };
          const nextQueue = [replacementItem, ...restQueue];
          saralPendingQueueRef.current = nextQueue;
          setSaralPendingQueue(nextQueue);
          replyText = buildSaralConfirmationPrompt({
            fieldKey: replacementItem.fieldKey,
            label: replacementItem.label,
            value: replacementItem.displayValue,
            lang: currentLang,
          });
        } else {
          // Clear queue while re-asking the rejected field, and stash remaining items
          saralDeferredQueueRef.current = restQueue.filter(
            (item) => item.fieldKey !== currentPending.fieldKey
          );
          saralPendingQueueRef.current = [];
          setSaralPendingQueue([]);
          saralLastAskedFieldRef.current = matchedSpec;
          replyText = buildSaralRetryFieldPrompt(matchedSpec, currentLang);
        }

        const finalReply = simplifySpeechForSaral(replyText, currentLang);
        setMessages((prev) => {
          const withoutOld = prev.filter((m) => m.id !== userMsgId);
          return [
            ...withoutOld,
            {
              id: userMsgId,
              role: 'user',
              text: cleanText,
              status: 'sent',
              inputSource,
            },
            {
              id: replyMsgId,
              role: 'assistant',
              text: finalReply,
              language: replyLangBcp47,
              status: 'sent',
            },
          ];
        });
        setStatusText('Ready to listen');
        speakIfEnabled(finalReply, replyLangBcp47, replyMsgId);
        return;
      }

      // Language Lock evaluation:
      // - Never runs language detection on < 4 words or low-confidence voice transcripts.
      // - Locks on first real message (6+ words, high confidence) or manual chip pick.
      // - Explicit switch ("switch to Tamil", "Tamil mein bolo", "Tamil-la pesunga") switches & locks immediately.
      // - When locked, only asks "Should I switch to ಕನ್ನಡ?" after 2 consecutive 6+ word high-confidence turns.
      lastTurnLowConfidenceRef.current =
        typeof voiceMeta?.confidence === 'number' &&
        Number.isFinite(voiceMeta.confidence) &&
        voiceMeta.confidence > 0 &&
        voiceMeta.confidence < LANGUAGE_DETECT_MIN_CONFIDENCE;
      const langDecision = evaluateLanguageLockTurn(
        {
          currentLang: selectedLanguages[0] || 'en',
          locked: languageLockedRef.current,
          otherLangStreakLang: otherLangStreakRef.current.lang,
          otherLangStreakCount: otherLangStreakRef.current.count,
        },
        cleanText,
        voiceMeta?.confidence ?? null
      );
      otherLangStreakRef.current = {
        lang: langDecision.nextState.otherLangStreakLang,
        count: langDecision.nextState.otherLangStreakCount,
      };
      if (langDecision.nextState.locked !== languageLockedRef.current) {
        languageLockedRef.current = langDecision.nextState.locked;
        setLanguageLocked(langDecision.nextState.locked);
      }

      if (langDecision.action === 'switch_explicit') {
        consecutiveNoiseTurnsRef.current = 0;
        setSelectedLanguages([langDecision.targetLang]);
        showLanguageToast(langDecision.targetLang);
        const switchedText = buildLanguageSwitchedReply(langDecision.targetLang);
        const switchedBcp47 =
          LANGUAGE_OPTIONS_BY_CODE.get(langDecision.targetLang)?.bcp47 || 'en-IN';
        const userMsgId = existingOptimisticUserId || createId('user-lang-switch');
        const replyMsgId = createId('arzi-lang-switch');
        setMessages((prev) => {
          const withoutOld = prev.filter((m) => m.id !== userMsgId);
          return [
            ...withoutOld,
            {
              id: userMsgId,
              role: 'user',
              text: cleanText,
              status: 'sent',
              inputSource,
            },
            {
              id: replyMsgId,
              role: 'assistant',
              text: switchedText,
              language: switchedBcp47,
              status: 'sent',
            },
          ];
        });
        setStatusText('Ready to listen');
        speakIfEnabled(switchedText, switchedBcp47, replyMsgId);
        return;
      }

      if (langDecision.action === 'ask_switch' && langDecision.proposedLang) {
        consecutiveNoiseTurnsRef.current = 0;
        pendingLanguageSwitchRef.current = langDecision.proposedLang;
        const askLang = langDecision.targetLang;
        const askText = buildLanguageSwitchQuestion(
          langDecision.proposedLang,
          askLang
        );
        const askBcp47 =
          LANGUAGE_OPTIONS_BY_CODE.get(askLang)?.bcp47 || 'en-IN';
        const userMsgId = existingOptimisticUserId || createId('user-lang-ask');
        const replyMsgId = createId('arzi-lang-ask');
        setMessages((prev) => {
          const withoutOld = prev.filter((m) => m.id !== userMsgId);
          return [
            ...withoutOld,
            {
              id: userMsgId,
              role: 'user',
              text: cleanText,
              status: 'sent',
              inputSource,
            },
            {
              id: replyMsgId,
              role: 'assistant',
              text: askText,
              language: askBcp47,
              status: 'sent',
            },
          ];
        });
        setStatusText('Ready to listen');
        speakIfEnabled(askText, askBcp47, replyMsgId);
        return;
      }

      const activeLanguages: LanguageCode[] = [langDecision.targetLang];
      if (langDecision.targetLang !== selectedLanguages[0]) {
        setSelectedLanguages([langDecision.targetLang]);
        showLanguageToast(langDecision.targetLang);
      }

      // Voice commands when the letter is ready (English & Hindi, whether hands-free is on or off)
      if (caseState?.ready && caseState.letter.trim()) {
        const readyCmd = parseReadyLetterCommand(cleanText);
        if (readyCmd) {
          const removeOptimisticUser = () => {
            if (!existingOptimisticUserId) return;
            setMessages((prev) =>
              prev.filter((m) => m.id !== existingOptimisticUserId)
            );
          };

          if (readyCmd.type === 'read') {
            removeOptimisticUser();
            handsFreeAwaitingReadyChoiceRef.current = false;
            readFullLetterNextRef.current = true;
            if (handsFreeEnabledRef.current) {
              pauseHandsFreeLoop("Paused, say 'Arzi' or tap to continue", true);
            }
            const btn = document.querySelector(
              '[data-testid="read-letter-btn"]'
            ) as HTMLButtonElement | null;
            triggerClickWithoutTap(btn);
            return;
          }

          if (readyCmd.type === 'download') {
            removeOptimisticUser();
            handsFreeAwaitingReadyChoiceRef.current = false;
            if (handsFreeEnabledRef.current) {
              pauseHandsFreeLoop("Paused, say 'Arzi' or tap to continue", true);
            }
            const btn = document.querySelector(
              '[data-testid="pdf-letter-btn"]'
            ) as HTMLButtonElement | null;
            triggerClickWithoutTap(btn);
            return;
          }

          if (readyCmd.type === 'whatsapp') {
            saralAwaitingWhatsAppRef.current = false;
            setSaralAwaitingWhatsApp(false);
            handsFreeAwaitingReadyChoiceRef.current = false;
            removeOptimisticUser();
            if (handsFreeEnabledRef.current) {
              pauseHandsFreeLoop("Paused, say 'Arzi' or tap to continue", true);
            }
            const btn = document.querySelector(
              '[data-testid="whatsapp-letter-btn"]'
            ) as HTMLElement | null;
            triggerClickWithoutTap(btn);
            return;
          }

          if (readyCmd.type === 'start_again') {
            handsFreeAwaitingReadyChoiceRef.current = false;
            const keepHandsFree = handsFreeEnabledRef.current;
            const btn = document.querySelector(
              '[data-testid="start-new-petition-btn"]'
            ) as HTMLButtonElement | null;
            triggerClickWithoutTap(btn);
            if (keepHandsFree) {
              const langCode = activeLanguages[0] || 'hi';
              const langBcp47 =
                LANGUAGE_OPTIONS_BY_CODE.get(langCode)?.bcp47 || 'hi-IN';
              handsFreePausedRef.current = false;
              setHandsFreePaused(false);
              consecutiveNoSpeechTurnsRef.current = 0;
              window.setTimeout(() => {
                speakIfEnabled(
                  getHandsFreeGreeting(langCode),
                  langBcp47,
                  `hf-greet:${langCode}`,
                  { forceSpeak: true, autoListenAfter: true }
                );
              }, 120);
            }
            return;
          }

          if (readyCmd.type === 'change_field') {
            const matchedSel = findFieldSelectionInLetter(
              caseState.letter,
              caseState.fields,
              readyCmd.fieldQuery
            );
            if (matchedSel) {
              removeOptimisticUser();
              setExternalLetterSelection({
                selection: matchedSel,
                seq: Date.now(),
              });
              window.setTimeout(() => {
                void handleToggleVoiceEditRef.current(matchedSel, true);
              }, 50);
              return;
            }
          }
        }

        const checklistAction = parseChecklistVoiceCommand(cleanText);
        if (checklistAction) {
          if (existingOptimisticUserId) {
            setMessages((prev) =>
              prev.filter((m) => m.id !== existingOptimisticUserId)
            );
          }
          const { nextState, tickedItem, nextPendingItem } =
            applyChecklistVoiceAction(
              submissionChecklistRef.current,
              checklistAction
            );
          submissionChecklistRef.current = nextState;
          setSubmissionChecklist(nextState);

          const activeLang =
            bcp47ToLanguageCode(caseState.reply_language) ||
            activeLanguages[0] ||
            'hi';
          const replyBcp47 =
            LANGUAGE_OPTIONS_BY_CODE.get(activeLang)?.bcp47 ||
            caseState.reply_language ||
            'hi-IN';
          const ackText = buildChecklistTickSpokenAck(
            activeLang,
            tickedItem,
            nextPendingItem
          );
          setStatusText(ackText);
          speakIfEnabled(ackText, replyBcp47, `checklist:${Date.now()}`);
          return;
        }

        if (awaitingFeedbackRef.current) {
          awaitingFeedbackRef.current = false;
          const fbLang: LanguageCode =
            activeLanguages[0] ||
            bcp47ToLanguageCode(caseState.reply_language) ||
            'hi';
          const fbBcp47 =
            LANGUAGE_OPTIONS_BY_CODE.get(fbLang)?.bcp47 ||
            caseState.reply_language ||
            'hi-IN';
          const timeTakenSeconds = readyEffortSnapshotRef.current
            ? Math.round(readyEffortSnapshotRef.current.durationMs / 1000)
            : effortStartedAtRef.current !== null
              ? Math.round(
                  Math.max(0, Date.now() - effortStartedAtRef.current) / 1000
                )
              : 0;
          const voiceTurns = readyEffortSnapshotRef.current
            ? readyEffortSnapshotRef.current.voiceTurns
            : effortVoiceTurnsRef.current;

          const entry = createFeedbackEntry({
            rawFeedback: cleanText,
            caseState,
            language: fbLang,
            timeTakenSeconds,
            voiceTurns,
            saralMode: saralModeRef.current,
          });
          if (entry) {
            appendFeedbackEntry(entry);
          }

          const thankYouRaw = buildFeedbackThankYou(
            fbLang,
            isAllGoodFeedback(cleanText)
          );
          const thankYou = saralModeRef.current
            ? simplifySpeechForSaral(thankYouRaw, fbLang)
            : thankYouRaw;
          const userMsgId = existingOptimisticUserId || createId('user-fb');
          const replyMsgId = createId('arzi-fb-thanks');

          setMessages((prev) => {
            const withoutOld = prev.filter((m) => m.id !== userMsgId);
            return [
              ...withoutOld,
              {
                id: userMsgId,
                role: 'user',
                text: cleanText,
                status: 'sent',
                inputSource,
              },
              {
                id: replyMsgId,
                role: 'assistant',
                text: thankYou,
                language: fbBcp47,
                status: 'sent',
              },
            ];
          });
          setStatusText('Feedback saved — thank you!');
          speakIfEnabled(thankYou, fbBcp47, replyMsgId);
          return;
        }
      }

      // On voice input: if random off-topic chatter doesn't match the conversation,
      // say "Sorry, it's noisy here, please say that again" instead of acting on it.
      if (
        inputSource === 'voice' &&
        !voiceMeta?.confirmed &&
        isVoiceNoiseMismatch(
          cleanText,
          Boolean(caseState),
          caseState?.missing?.[0] || null
        )
      ) {
        handleDiscardedNoiseTurn(existingOptimisticUserId, true);
        return;
      }

      // Politely redirect non-civic text requests (e.g. "tell me a joke")
      if (isOffTopicUtterance(cleanText, Boolean(caseState))) {
        respondPoliteOffTopic(
          activeLanguages[0] || 'hi',
          false,
          cleanText,
          existingOptimisticUserId,
          inputSource
        );
        return;
      }

      // Valid non-noise speech resets consecutive noise counter
      consecutiveNoiseTurnsRef.current = 0;

      // Confirm when unsure (borderline confidence) OR when voice contains a key detail
      // (name, ID number, PIN code, place) before committing to the petition or Gemini.
      if (
        inputSource === 'voice' &&
        !voiceMeta?.confirmed &&
        !saralModeRef.current
      ) {
        const detailToConfirm = extractVoiceDetailToConfirm({
          text: cleanText,
          confidence: voiceMeta?.confidence ?? null,
          noisyRoomMode: noisyRoomModeRef.current,
          currentlyAskedField: caseState?.missing?.[0] || null,
        });
        if (detailToConfirm) {
          pendingVoiceConfirmRef.current = detailToConfirm;
          const confirmLang = activeLanguages[0] || 'hi';
          const confirmBcp47 =
            LANGUAGE_OPTIONS_BY_CODE.get(confirmLang)?.bcp47 || 'hi-IN';
          const confirmPrompt = buildVoiceConfirmPrompt(
            detailToConfirm,
            confirmLang
          );
          const userMsgId =
            existingOptimisticUserId || createId('user-voice-confirm');
          const replyMsgId = createId('arzi-voice-confirm');
          setMessages((prev) => {
            const withoutOld = prev.filter((m) => m.id !== userMsgId);
            return [
              ...withoutOld,
              {
                id: userMsgId,
                role: 'user',
                text: cleanText,
                status: 'sent',
                inputSource,
              },
              {
                id: replyMsgId,
                role: 'assistant',
                text: confirmPrompt,
                language: confirmBcp47,
                status: 'sent',
              },
            ];
          });
          setStatusText('Ready to listen');
          speakIfEnabled(confirmPrompt, confirmBcp47, replyMsgId);
          return;
        }
      }

      lastUserStatementRef.current = cleanText;
      startEffortIfNeeded();
      if (inputSource === 'voice') {
        incrementEffortVoiceTurn();
      } else {
        effortUsedTypingRef.current = true;
      }
      setFallbackNotice(null);
      setShowTemplateFallback(false);
      const userId = existingOptimisticUserId || createId('user');
      const pendingAssistantId = createId('arzi-pending');
      const todayDate = formatIndianDate(new Date());

      const userMsg: ChatMessage = {
        id: userId,
        role: 'user',
        text: cleanText,
        status: 'sending',
        inputSource,
      };
      const optimisticAssistantMsg: ChatMessage = {
        id: pendingAssistantId,
        role: 'assistant',
        text: 'Writing your letter…',
        isOptimistic: true,
        status: 'sending',
      };

      // Snapshot clean prior history before optimistic append
      const priorMessages = messages.filter(
        (m) => m.id !== userId && !m.isOptimistic && m.status !== 'error'
      );

      const priorUserTexts = priorMessages
        .filter((m) => m.role === 'user')
        .map((m) => m.text);

      // Offline deterministic mode when Gemini is not available
      if (!hasGemini) {
        const offlineTurn = buildValidatedCaseTurn({
          latestUserUtterance: cleanText,
          priorCase: caseState,
          selectedLanguages: activeLanguages,
          todayDate,
          userMessages: priorUserTexts,
          aiResult: null,
          forceTemplate: true,
        });
        const saralApplied = saralModeRef.current
          ? applySaralTurnResult(
              offlineTurn,
              caseState,
              activeLanguages,
              todayDate
            )
          : null;
        const baseOfflineCase = saralApplied ? saralApplied.caseState : offlineTurn.caseState;
        const nextCase: CaseState = {
          ...baseOfflineCase,
          letterLanguage: 'en',
          isOfflineEnglishFallback: baseOfflineCase.letter.trim().length > 0,
        };
        const nextReply = saralApplied ? saralApplied.replyText : offlineTurn.replyText;
        const nextLang = saralApplied
          ? saralApplied.replyLanguage
          : offlineTurn.replyLanguage;
        const effortLang =
          bcp47ToLanguageCode(nextLang) ||
          activeLanguages[0] ||
          'hi';
        const effortSpoken = !caseState?.ready
          ? finalizeEffortOnReady(nextCase, effortLang)
          : null;
        clearLetterEditTimer();
        lastCommittedLetterRef.current = nextCase.letter;
        setCaseState(nextCase);

        const assistantId = createId('arzi-offline');
        setMessages((prev) => {
          const withoutOld = prev.filter(
            (m) => m.id !== userId && m.status !== 'error'
          );
          return [
            ...withoutOld,
            { ...userMsg, status: 'sent' as const },
            {
              id: assistantId,
              role: 'assistant',
              text: nextReply,
              language: nextLang,
              status: 'sent' as const,
            },
          ];
        });
        setFallbackNotice(null);
        setShowTemplateFallback(false);
        setStatusText('Built from offline template');
        const justBecameReady = Boolean(nextCase.ready && !caseState?.ready);
        const inConversationMode =
          handsFreeEnabledRef.current && !handsFreePausedRef.current;
        let spokenOffline = saralModeRef.current
          ? nextReply
          : composeReadySpeech(nextReply, effortSpoken);
        if (justBecameReady && inConversationMode) {
          const shortSummary =
            nextCase.summary_spoken?.trim() ||
            buildLocalizedPlainSummary(nextCase, effortLang);
          spokenOffline =
            `${shortSummary} ${getReadyLetterActionPrompt(effortLang)}`.trim();
          handsFreeAwaitingReadyChoiceRef.current = true;
        }
        isBusyRef.current = false;
        setIsBusy(false);
        speakIfEnabled(spokenOffline, nextLang, assistantId, {
          autoListenAfter: true,
        });
        return;
      }

      // Optimistically render user turn + drafting indicator immediately
      setMessages((prev) => {
        const withoutOld = prev.filter(
          (m) => m.id !== userId && m.status !== 'error'
        );
        return [...withoutOld, userMsg, optimisticAssistantMsg];
      });
      isBusyRef.current = true;
      setIsBusy(true);
      setStatusText('Writing your letter…');
      speakOneMoment(activeLanguages[0] || 'hi');

      const tryThink = () =>
        runGeminiThink(
          userMsg,
          priorMessages,
          caseState,
          pendingAssistantId,
          false,
          activeLanguages
        );

      try {
        try {
          await tryThink();
        } catch {
          // Retry once automatically on failure (including timeout) before falling back to template
          setStatusText('Retrying… Writing your letter…');
          await waitMs(400);
          await tryThink();
        }
      } catch {
        // Build letter automatically from 12-type offline template + collected fields
        const offlineTurn = buildValidatedCaseTurn({
          latestUserUtterance: cleanText,
          priorCase: caseState,
          selectedLanguages: activeLanguages,
          todayDate,
          userMessages: priorUserTexts,
          aiResult: null,
          forceTemplate: true,
        });
        const saralApplied = saralModeRef.current
          ? applySaralTurnResult(
              offlineTurn,
              caseState,
              activeLanguages,
              todayDate
            )
          : null;
        const baseFallbackCase = saralApplied ? saralApplied.caseState : offlineTurn.caseState;
        const nextCase: CaseState = {
          ...baseFallbackCase,
          letterLanguage: 'en',
          isOfflineEnglishFallback: baseFallbackCase.letter.trim().length > 0,
        };
        const nextReply = saralApplied ? saralApplied.replyText : offlineTurn.replyText;
        const nextLang = saralApplied
          ? saralApplied.replyLanguage
          : offlineTurn.replyLanguage;
        const effortLang =
          bcp47ToLanguageCode(nextLang) ||
          activeLanguages[0] ||
          'hi';
        const effortSpoken = !caseState?.ready
          ? finalizeEffortOnReady(nextCase, effortLang)
          : null;

        clearLetterEditTimer();
        lastCommittedLetterRef.current = nextCase.letter;
        setCaseState(nextCase);

        const retryPrompt = getRetrySpokenMessage(activeLanguages, inputSource);
        const fallbackReplyId = createId('arzi-offline');
        // Keep user turn retryable + show friendly alert, while delivering the working offline template letter & next question
        setMessages((prev) =>
          prev
            .map((m) => {
              if (m.id === userId) {
                return { ...m, isOptimistic: false, status: 'error' as const };
              }
              if (m.id === pendingAssistantId) {
                return {
                  id: fallbackReplyId,
                  role: 'assistant' as const,
                  text: nextReply,
                  language: nextLang,
                  status: 'sent' as const,
                };
              }
              return m;
            })
        );
        setFallbackNotice(retryPrompt.text);
        setShowTemplateFallback(true);
        setStatusText('Built from offline template');
        const justBecameReady = Boolean(nextCase.ready && !caseState?.ready);
        const inConversationMode =
          handsFreeEnabledRef.current && !handsFreePausedRef.current;
        let spokenFallback = saralModeRef.current
          ? nextReply
          : composeReadySpeech(nextReply, effortSpoken);
        if (justBecameReady && inConversationMode) {
          const shortSummary =
            nextCase.summary_spoken?.trim() ||
            buildLocalizedPlainSummary(nextCase, effortLang);
          spokenFallback =
            `${shortSummary} ${getReadyLetterActionPrompt(effortLang)}`.trim();
          handsFreeAwaitingReadyChoiceRef.current = true;
        }
        isBusyRef.current = false;
        setIsBusy(false);
        speakIfEnabled(spokenFallback, nextLang, fallbackReplyId, {
          autoListenAfter: true,
        });
      } finally {
        isBusyRef.current = false;
        setIsBusy(false);
      }
    },
    [
      applySaralTurnResult,
      caseState,
      clearLetterEditTimer,
      composeReadySpeech,
      finalizeEffortOnReady,
      hasGemini,
      incrementEffortVoiceTurn,
      messages,
      pauseHandsFreeLoop,
      respondPoliteOffTopic,
      runGeminiThink,
      selectedLanguages,
      showLanguageToast,
      speakIfEnabled,
      speakOneMoment,
      speakRetryPrompt,
      startEffortIfNeeded,
    ]
  );

  const handleUseTemplateFallback = useCallback(
    (explicitDocType?: DocType) => {
      startEffortIfNeeded();
      const statement = lastUserStatementRef.current;
      const chosenType =
        explicitDocType ||
        caseState?.doc_type ||
        detectDocTypeFromText(statement);
      const todayDate = formatIndianDate(new Date());
      const { caseState: rawTemplateCase, assistantReply } =
        buildTemplateFallbackCase(
          chosenType,
          statement,
          selectedLanguages,
          todayDate,
          caseState?.fields || []
        );

      const desiredLang: LanguageCode =
        manualLetterLangRef.current ||
        (settings.letterLanguage !== 'auto' &&
        settings.letterLanguage !== 'speaker' &&
        isLanguageCode(settings.letterLanguage)
          ? settings.letterLanguage
          : resolveDefaultLetterLanguage({
              docType: rawTemplateCase.doc_type,
              authority: rawTemplateCase.authority,
              fields: rawTemplateCase.fields,
              spokenLanguage: selectedLanguages[0] || 'hi',
              userTexts: statement
                ? [...userTextsForLetterLang, statement]
                : userTextsForLetterLang,
            }));

      const templateCase: CaseState = {
        ...rawTemplateCase,
        letterLanguage: 'en',
        isOfflineEnglishFallback:
          !hasGemini && rawTemplateCase.letter.trim().length > 0,
      };

      const effortLang =
        bcp47ToLanguageCode(templateCase.reply_language) ||
        selectedLanguages[0] ||
        'hi';
      const effortSpoken = !caseState?.ready
        ? finalizeEffortOnReady(templateCase, effortLang)
        : null;

      clearLetterEditTimer();
      lastCommittedLetterRef.current = templateCase.letter;
      setCaseState(templateCase);
      setFallbackNotice(null);
      setShowTemplateFallback(false);

      const replyId = createId('arzi-template');
      setMessages((prev) => [
        ...prev.map((m) =>
          m.status === 'error' ? { ...m, status: 'sent' as const } : m
        ),
        {
          id: replyId,
          role: 'assistant',
          text: assistantReply,
          language: templateCase.reply_language,
          status: 'sent',
        },
      ]);
      setStatusText('Built from offline template');
      speakIfEnabled(
        composeReadySpeech(assistantReply, effortSpoken),
        templateCase.reply_language,
        replyId
      );

      // If AI is available and chosen letter language is non-English, translate the English template automatically
      if (hasGemini && desiredLang !== 'en' && templateCase.letter.trim()) {
        setIsTranslatingLetter(true);
        void translateLetterWithGemini({
          letter: templateCase.letter,
          targetLang: desiredLang,
          fields: templateCase.fields,
          userMessages: statement
            ? [...userTextsForLetterLang, statement]
            : userTextsForLetterLang,
          docType: templateCase.doc_type,
          todayDate,
        })
          .then((translated) => {
            if (translated) {
              lastCommittedLetterRef.current = translated;
              setCaseState((prev) =>
                prev
                  ? {
                      ...prev,
                      letter: translated,
                      letterLanguage: desiredLang,
                      isOfflineEnglishFallback: false,
                    }
                  : prev
              );
            } else {
              setCaseState((prev) =>
                prev
                  ? { ...prev, letterLanguage: 'en', isOfflineEnglishFallback: true }
                  : prev
              );
            }
          })
          .catch(() => {
            setCaseState((prev) =>
              prev
                ? { ...prev, letterLanguage: 'en', isOfflineEnglishFallback: true }
                : prev
            );
          })
          .finally(() => {
            setIsTranslatingLetter(false);
          });
      }
    },
    [
      caseState?.doc_type,
      caseState?.fields,
      caseState?.ready,
      clearLetterEditTimer,
      composeReadySpeech,
      finalizeEffortOnReady,
      hasGemini,
      selectedLanguages,
      settings.letterLanguage,
      speakIfEnabled,
      handleDiscardedNoiseTurn,
      startEffortIfNeeded,
      translateLetterWithGemini,
      userTextsForLetterLang,
    ]
  );

  const handleRetryMessage = useCallback(
    (msg: ChatMessage) => {
      if (isBusy) return;
      void handleUserUtterance(msg.text, msg.id, msg.inputSource || 'text');
    },
    [handleUserUtterance, isBusy]
  );

  const handleNoSpeechTurn = useCallback(
    (pendingVoiceId?: string) => {
      const currentLang: LanguageCode = selectedLanguagesRef.current[0] || 'hi';
      if (pendingVoiceId) {
        setMessages((prev) => prev.filter((m) => m.id !== pendingVoiceId));
      }

      consecutiveNoiseTurnsRef.current += 1;
      if (
        consecutiveNoiseTurnsRef.current >= NOISY_ROOM_SUGGESTION_THRESHOLD &&
        !noisyRoomModeRef.current
      ) {
        consecutiveNoiseTurnsRef.current = 0;
        const replyBcp47 =
          LANGUAGE_OPTIONS_BY_CODE.get(currentLang)?.bcp47 || 'hi-IN';
        const suggestion = getNoisyRoomSuggestionPrompt(currentLang);
        setFallbackNotice(suggestion);
        setShowTemplateFallback(false);
        setStatusText(suggestion);
        speakIfEnabled(
          suggestion,
          replyBcp47,
          `noisy-room-suggest:${currentLang}`,
          {
            forceSpeak: true,
            autoListenAfter:
              handsFreeEnabledRef.current && !handsFreePausedRef.current,
          }
        );
        return;
      }

      if (handsFreeEnabledRef.current && !handsFreePausedRef.current) {
        consecutiveNoSpeechTurnsRef.current += 1;
        if (consecutiveNoSpeechTurnsRef.current >= 2) {
          pauseHandsFreeLoop("Paused, say 'Arzi' or tap to continue");
          return;
        }
        // First silent turn: prompt politely and re-open mic after speaking ends + 300ms
        respondPoliteOffTopic(currentLang, true, undefined, undefined, 'voice');
        return;
      }

      respondPoliteOffTopic(currentLang, true, undefined, undefined, 'voice');
    },
    [pauseHandsFreeLoop, respondPoliteOffTopic, speakIfEnabled]
  );

  const finalizeMicCapture = useCallback(
    async (reason: MicStopReason, token?: number) => {
      if (isFinalizingMicRef.current) return;
      if (token !== undefined && activeRecordingTokenRef.current !== token) {
        return;
      }
      if (!browserRecRef.current && !recordingRef.current) return;

      isFinalizingMicRef.current = true;
      activeRecordingTokenRef.current += 1;
      const activeBrowserRec = browserRecRef.current;
      const activeAudioRec = recordingRef.current;
      browserRecRef.current = null;
      recordingRef.current = null;

      isRecordingRef.current = false;
      setIsRecording(false);

      const primaryLang: LanguageCode = selectedLanguagesRef.current[0] || 'hi';

      // Fast path when VAD or SpeechRecognition timed out with zero detected speech
      if (reason === 'no_speech') {
        activeBrowserRec?.cancel();
        activeAudioRec?.cancel();
        isFinalizingMicRef.current = false;
        handleNoSpeechTurn();
        return;
      }

      // Discard pure background noise or short bursts (< 600ms) before hitting Gemini
      if (activeAudioRec && !activeAudioRec.hadSpeech()) {
        activeAudioRec.cancel();
        isFinalizingMicRef.current = false;
        handleDiscardedNoiseTurn(undefined, false);
        return;
      }

      isBusyRef.current = true;
      setIsBusy(true);
      setStatusText(getMicStateLabel(primaryLang, 'thinking'));

      const pendingVoiceId = createId('user-voice');
      setMessages((prev) => [
        ...prev,
        {
          id: pendingVoiceId,
          role: 'user',
          text: 'Transcribing your voice…',
          isOptimistic: true,
          status: 'sending',
        },
      ]);

      try {
        let transcript = '';
        let recognitionConfidence: number | null = null;
        let speechDurationMs = 0;

        if (activeBrowserRec) {
          if (reason === 'manual') {
            activeBrowserRec.stop();
          }
          transcript = await activeBrowserRec.resultPromise;
          const meta = activeBrowserRec.getMeta();
          recognitionConfidence = meta.confidence;
          speechDurationMs = meta.durationMs;
        } else if (activeAudioRec) {
          speechDurationMs = activeAudioRec.getSpeechDurationMs();
          const wavBase64 = await activeAudioRec.stop();
          transcript = await transcribeRecordedAudio(wavBase64);
        }

        if (transcript && transcript.trim()) {
          // Pause Conversation mode when user says stop / ruko / nillu / niruthu
          if (
            handsFreeEnabledRef.current &&
            isStopConversationCommand(transcript)
          ) {
            setMessages((prev) => prev.filter((m) => m.id !== pendingVoiceId));
            isBusyRef.current = false;
            setIsBusy(false);
            pauseHandsFreeLoop("Paused, say 'Arzi' or tap to continue");
            return;
          }

          // Discard empty, <2-word, filler ("hmm", "ah"), short-burst, or low-confidence noise
          const noiseDecision = evaluateTranscriptNoise({
            text: transcript,
            confidence: recognitionConfidence,
            durationMs: speechDurationMs,
            noisyRoomMode: noisyRoomModeRef.current,
            awaitingConfirmation: Boolean(
              pendingVoiceConfirmRef.current ||
                pendingLanguageSwitchRef.current ||
                saralPendingQueueRef.current.length > 0 ||
                saralAwaitingWhatsAppRef.current
            ),
            allowReadyCommands: Boolean(caseState?.ready),
            allowStopCommands: handsFreeEnabledRef.current,
            expectingSingleFieldAnswer: Boolean(
              caseState && !caseState.ready && caseState.missing.length > 0
            ),
          });

          if (!noiseDecision.accepted) {
            isBusyRef.current = false;
            setIsBusy(false);
            handleDiscardedNoiseTurn(pendingVoiceId, false);
            return;
          }

          consecutiveNoSpeechTurnsRef.current = 0;
          resetHandsFreeInactivityTimer();

          isBusyRef.current = false;
          setIsBusy(false);
          await handleUserUtterance(transcript, pendingVoiceId, 'voice', {
            confidence: recognitionConfidence,
            durationMs: speechDurationMs,
            confirmed: false,
          });
        } else {
          isBusyRef.current = false;
          setIsBusy(false);
          handleNoSpeechTurn(pendingVoiceId);
        }
      } catch (err) {
        setMessages((prev) => prev.filter((m) => m.id !== pendingVoiceId));
        const errCode =
          err && typeof err === 'object' && 'code' in err
            ? String((err as { code?: unknown }).code || '')
            : '';
        const msg = err instanceof Error ? err.message : '';
        const currentLang: LanguageCode =
          selectedLanguagesRef.current[0] || 'hi';

        if (/cancelled/i.test(errCode || msg)) {
          return;
        }

        if (/language-not-supported|not-supported/i.test(errCode || msg)) {
          browserUnsupportedLangsRef.current.add(currentLang);
          setFallbackNotice(null);
          setShowTemplateFallback(false);
          if (hasGemini) {
            setStatusText('Ready to listen');
          } else {
            setStatusText('Type your problem below');
            setFocusTypingSignal((n) => n + 1);
          }
        } else if (
          /not-allowed|service-not-allowed|denied|permission/i.test(msg)
        ) {
          if (handsFreeEnabledRef.current) {
            handsFreeEnabledRef.current = false;
            handsFreePausedRef.current = false;
            setHandsFreeEnabled(false);
            setHandsFreePaused(false);
          }
          switchToTypingFallback(
            'Microphone permission was denied. Switched to the typing box below — you can type your problem instead.'
          );
        } else if (
          /audio-capture|notfound|unavailable|getusermedia|secure context/i.test(
            msg
          )
        ) {
          switchToTypingFallback(
            'Microphone is unavailable on this device. Switched to the typing box below — you can type your problem instead.'
          );
        } else if (/no speech|no-speech|transcribe_empty/i.test(errCode || msg)) {
          isBusyRef.current = false;
          setIsBusy(false);
          handleNoSpeechTurn();
        } else {
          const retryPrompt = getRetrySpokenMessage(
            selectedLanguagesRef.current
          );
          setFallbackNotice(retryPrompt.text);
          setShowTemplateFallback(true);
          setStatusText(retryPrompt.text);
        }
      } finally {
        isBusyRef.current = false;
        setIsBusy(false);
        isFinalizingMicRef.current = false;
      }
    },
    [
      caseState,
      handleDiscardedNoiseTurn,
      handleNoSpeechTurn,
      handleUserUtterance,
      hasGemini,
      pauseHandsFreeLoop,
      resetHandsFreeInactivityTimer,
      switchToTypingFallback,
      transcribeRecordedAudio,
    ]
  );

  const startMicListening = useCallback(async () => {
    if (
      isBusyRef.current ||
      isRecordingRef.current ||
      isVoiceEditingRef.current ||
      isSpeakingRef.current
    ) {
      return;
    }

    startEffortIfNeeded();
    clearHandsFreeAutoListenTimer();
    stopWakeListener();
    stopSpeaking();
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    setFallbackNotice(null);
    setShowTemplateFallback(false);

    const activeLangs = selectedLanguagesRef.current;
    const primaryLang: LanguageCode = activeLangs[0] || 'hi';
    const isNoisyRoom = noisyRoomModeRef.current;
    const forceGeminiForLang =
      requiresGeminiSpeechInput(primaryLang) ||
      browserUnsupportedLangsRef.current.has(primaryLang);
    const useBrowserEngine =
      !forceGeminiForLang &&
      (settings.speechEngine === 'browser' ||
        (settings.speechEngine === 'auto' && !hasGemini)) &&
      isBrowserSpeechRecognitionSupported();

    if (!useBrowserEngine && !hasGemini) {
      setFallbackNotice(null);
      setShowTemplateFallback(false);
      setStatusText('Type your problem below');
      setFocusTypingSignal((n) => n + 1);
      return;
    }

    const token = ++activeRecordingTokenRef.current;
    const noSpeechTimeoutMs = handsFreeEnabledRef.current ? 6000 : 8500;

    try {
      if (useBrowserEngine) {
        const handle = runBrowserSpeechRecognition(activeLangs, {
          silenceMs: 1500,
          maxDurationMs: 30_000,
          noSpeechTimeoutMs,
          holdToTalk: isNoisyRoom,
          onAutoEnd: (reason) => {
            if (activeRecordingTokenRef.current !== token) return;
            void finalizeMicCaptureRef.current(
              reason === 'no_speech'
                ? 'no_speech'
                : reason === 'max_duration'
                  ? 'max_duration'
                  : 'silence',
              token
            );
          },
        });
        browserRecRef.current = handle;
      } else {
        const handle = await startMicRecording({
          silenceMs: 1500,
          calibrationMs: 500,
          minSpeechBurstMs: DEFAULT_MIN_SPEECH_BURST_MS,
          maxDurationMs: 30_000,
          noSpeechTimeoutMs,
          noisyRoomMode: isNoisyRoom,
          autoStopOnSilence: !isNoisyRoom,
          onAutoStop: (reason) => {
            if (activeRecordingTokenRef.current !== token) return;
            void finalizeMicCaptureRef.current(reason, token);
          },
        });
        if (activeRecordingTokenRef.current !== token) {
          handle.cancel();
          return;
        }
        recordingRef.current = handle;
      }
      isRecordingRef.current = true;
      setIsRecording(true);
      setStatusText(
        isNoisyRoom
          ? getHoldToTalkLabel(primaryLang, true)
          : getMicStateLabel(primaryLang, 'listening')
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (handsFreeEnabledRef.current) {
        handsFreeEnabledRef.current = false;
        handsFreePausedRef.current = false;
        setHandsFreeEnabled(false);
        setHandsFreePaused(false);
      }
      if (/denied|notallowed|permission/i.test(msg)) {
        switchToTypingFallback(
          'Microphone permission was denied. Switched to the typing box below — you can type your problem instead.'
        );
      } else {
        switchToTypingFallback(
          'Microphone is unavailable on this device. Switched to the typing box below — you can type your problem instead.'
        );
      }
    }
  }, [
    clearHandsFreeAutoListenTimer,
    hasGemini,
    settings.speechEngine,
    startEffortIfNeeded,
    stopWakeListener,
    switchToTypingFallback,
  ]);

  const handleHoldMicStart = useCallback(async () => {
    if (!noisyRoomModeRef.current || isBusyRef.current || isRecordingRef.current) {
      return;
    }
    stopSpeaking();
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    await startMicListening();
  }, [startMicListening]);

  const handleHoldMicEnd = useCallback(async () => {
    if (!noisyRoomModeRef.current) return;
    if (isRecordingRef.current) {
      await finalizeMicCapture('manual');
    } else {
      // Released before getUserMedia resolved -> cancel any pending startup
      activeRecordingTokenRef.current += 1;
    }
  }, [finalizeMicCapture]);

  const handleToggleMic = useCallback(async () => {
    // Noisy room mode uses hold-to-talk rather than tap toggle
    if (noisyRoomModeRef.current) {
      return;
    }

    // Conversation mode (hands-free ON): tapping mic pauses active loop, or resumes if paused
    if (handsFreeEnabledRef.current) {
      if (!handsFreePausedRef.current) {
        pauseHandsFreeLoop("Paused, say 'Arzi' or tap to continue");
      } else {
        handleResumeHandsFreeRef.current();
      }
      return;
    }

    // Tap mode (hands-free OFF)
    if (isBusyRef.current) return;

    if (isRecordingRef.current) {
      // Manual stop while recording in Tap mode still stops immediately and sends speech
      await finalizeMicCapture('manual');
      return;
    }

    stopSpeaking();
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    await startMicListening();
  }, [finalizeMicCapture, pauseHandsFreeLoop, startMicListening]);

  const applyVoiceEdit = useCallback(
    async (spokenFix: string, sel: LetterSelection) => {
      if (!caseState) return;
      startEffortIfNeeded();
      incrementEffortVoiceTurn();
      const baseLetter = caseState.letter;
      const initialReplacement = spokenFix.trim();
      const noteId = createId('edit');
      const historyEditId = createId('user-edit');

      const buildLetterWith = (value: string) =>
        baseLetter.slice(0, sel.start) + value + baseLetter.slice(sel.end);

      // Optimistically splice spoken fix into the letter and chat log immediately
      clearLetterEditTimer();
      const initialLetter = buildLetterWith(initialReplacement);
      lastCommittedLetterRef.current = initialLetter;
      setCaseState((prev) =>
        prev ? { ...prev, letter: initialLetter } : prev
      );
      setMessages((prev) => [
        ...prev,
        {
          id: noteId,
          role: 'assistant',
          text: `✏️ ${sel.selectedText} → ${initialReplacement}`,
          isEditNote: true,
          isOptimistic: hasGemini,
        },
        {
          id: historyEditId,
          role: 'user',
          text: `Updated "${sel.selectedText}" in the letter to "${initialReplacement}".`,
          isOptimistic: hasGemini,
          status: hasGemini ? 'sending' : 'sent',
        },
      ]);

      if (!hasGemini) {
        setStatusText('Letter updated by voice');
        return;
      }

      let finalReplacement = initialReplacement;
      setIsRefiningEdit(true);
      setStatusText('Polishing correction in letter tone…');

      try {
        const res = await fetch('/api/gemini', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'voice_edit',
            model: settings.geminiModel,
            spokenFix,
            beforeText: sel.beforeText,
            selectedText: sel.selectedText,
            afterText: sel.afterText,
            letterLanguage: activeLetterLanguage,
            docType: caseState.doc_type,
            authority: caseState.authority,
          }),
        });

        const data = await res.json();
        if (
          res.ok &&
          typeof data?.replacement_text === 'string' &&
          data.replacement_text.trim()
        ) {
          finalReplacement = data.replacement_text.trim();
        }
      } catch {
        // Keep the optimistic spokenFix if voice_edit refinement fails
      } finally {
        setIsRefiningEdit(false);
      }

      if (finalReplacement !== initialReplacement) {
        const refinedLetter = buildLetterWith(finalReplacement);
        lastCommittedLetterRef.current = refinedLetter;
        setCaseState((prev) =>
          prev ? { ...prev, letter: refinedLetter } : prev
        );
      }

      setMessages((prev) =>
        prev.map((m) => {
          if (m.id === noteId) {
            return {
              ...m,
              text: `✏️ ${sel.selectedText} → ${finalReplacement}`,
              isOptimistic: false,
            };
          }
          if (m.id === historyEditId) {
            return {
              ...m,
              text: `Updated "${sel.selectedText}" in the letter to "${finalReplacement}".`,
              isOptimistic: false,
              status: 'sent',
            };
          }
          return m;
        })
      );
      setStatusText('Letter updated by voice');
    },
    [
      activeLetterLanguage,
      caseState,
      clearLetterEditTimer,
      hasGemini,
      incrementEffortVoiceTurn,
      settings.geminiModel,
      startEffortIfNeeded,
    ]
  );

  const handleManualLetterChange = useCallback(
    (nextLetter: string) => {
      if (letterReaderControllerRef.current) {
        letterReaderControllerRef.current.stop();
        letterReaderControllerRef.current = null;
        setLetterReaderState(null);
      }
      setCaseState((prev) => (prev ? { ...prev, letter: nextLetter } : prev));
      clearLetterEditTimer();

      letterEditTimerRef.current = window.setTimeout(() => {
        letterEditTimerRef.current = null;
        if (nextLetter === lastCommittedLetterRef.current) return;
        lastCommittedLetterRef.current = nextLetter;
        setMessages((prev) => [
          ...prev,
          {
            id: createId('edit-letter'),
            role: 'assistant',
            text: '✏️ Letter updated',
            isEditNote: true,
          },
          {
            id: createId('user-letter-sync'),
            role: 'user',
            text: `I updated the letter text directly. Keep these changes in all future turns:\n\n${nextLetter}`,
            hiddenInChat: true,
            status: 'sent',
          },
        ]);
        setStatusText('Letter updated');
      }, 1500);
    },
    [clearLetterEditTimer]
  );

  const handleToggleVoiceEdit = async (
    selection: LetterSelection | null,
    bypassBusyCheck = false
  ) => {
    if (isBusy && !bypassBusyCheck) return;
    stopSpeaking();
    setIsSpeaking(false);
    setFallbackNotice(null);
    setShowTemplateFallback(false);

    if (isVoiceEditing) {
      setIsVoiceEditing(false);
      setIsBusy(true);
      setStatusText('Applying spoken correction…');
      const activeSel = pendingSelectionRef.current;
      pendingSelectionRef.current = null;

      try {
        let spokenFix = '';
        if (browserRecRef.current) {
          const rec = browserRecRef.current;
          browserRecRef.current = null;
          rec.stop();
          spokenFix = await rec.resultPromise;
        } else if (recordingRef.current) {
          const rec = recordingRef.current;
          recordingRef.current = null;
          const wavBase64 = await rec.stop();
          spokenFix = await transcribeRecordedAudio(wavBase64);
        }

        if (spokenFix && activeSel) {
          await applyVoiceEdit(spokenFix, activeSel);
        }
      } catch (err) {
        const errCode =
          err && typeof err === 'object' && 'code' in err
            ? String((err as { code?: unknown }).code || '')
            : '';
        const msg = err instanceof Error ? err.message : '';
        const currentLang: LanguageCode = selectedLanguages[0] || 'hi';
        if (/language-not-supported|not-supported/i.test(errCode || msg)) {
          browserUnsupportedLangsRef.current.add(currentLang);
          setFallbackNotice(null);
          setShowTemplateFallback(false);
          setStatusText('Ready to listen');
        } else {
          const retryPrompt = getRetrySpokenMessage(selectedLanguages);
          setFallbackNotice(retryPrompt.text);
          setShowTemplateFallback(false);
          setStatusText(retryPrompt.text);
        }
      } finally {
        setIsBusy(false);
      }
      return;
    }

    if (!selection) return;
    const primaryLang: LanguageCode = selectedLanguages[0] || 'hi';
    const forceGeminiForLang =
      requiresGeminiSpeechInput(primaryLang) ||
      browserUnsupportedLangsRef.current.has(primaryLang);
    const useBrowserEngine =
      !forceGeminiForLang &&
      (settings.speechEngine === 'browser' ||
        (settings.speechEngine === 'auto' && !hasGemini)) &&
      isBrowserSpeechRecognitionSupported();

    if (!useBrowserEngine && !hasGemini) {
      setFallbackNotice(null);
      setShowTemplateFallback(false);
      setStatusText('You can edit the letter text directly');
      return;
    }

    pendingSelectionRef.current = selection;
    try {
      if (useBrowserEngine) {
        browserRecRef.current = runBrowserSpeechRecognition(selectedLanguages, {
          silenceMs: 0,
          noSpeechTimeoutMs: 0,
        });
      } else {
        recordingRef.current = await startMicRecording({ enableVad: false });
      }
      setIsVoiceEditing(true);
      setStatusText(`Speak replacement for "${selection.selectedText}"…`);
    } catch (err) {
      pendingSelectionRef.current = null;
      const msg = err instanceof Error ? err.message : '';
      if (/denied|notallowed|permission/i.test(msg)) {
        switchToTypingFallback(
          'Microphone permission was denied. You can edit the letter directly or type below.'
        );
      } else {
        switchToTypingFallback(
          'Microphone is unavailable on this device. You can edit the letter directly or type below.'
        );
      }
    }
  };

  startMicListeningRef.current = startMicListening;
  finalizeMicCaptureRef.current = finalizeMicCapture;
  handleToggleVoiceEditRef.current = handleToggleVoiceEdit;

  const handleResumeHandsFree = useCallback(() => {
    if (!handsFreeEnabledRef.current) return;
    stopWakeListener();
    clearHandsFreeAutoListenTimer();
    handsFreePausedRef.current = false;
    consecutiveNoSpeechTurnsRef.current = 0;
    setHandsFreePaused(false);
    resetHandsFreeInactivityTimer();
    void startMicListeningRef.current();
  }, [
    clearHandsFreeAutoListenTimer,
    resetHandsFreeInactivityTimer,
    stopWakeListener,
  ]);

  handleResumeHandsFreeRef.current = handleResumeHandsFree;

  // Wake-word ("Arzi") listener runs ONLY while Hands-free is ON and PAUSED (never while speaking or active listening)
  useEffect(() => {
    const canListenForWakeWord =
      isWakeWordSupported &&
      handsFreeEnabled &&
      handsFreePaused &&
      !isTabHidden &&
      !isRecording &&
      !isVoiceEditing &&
      !isBusy &&
      !isSpeaking;

    if (!canListenForWakeWord) {
      stopWakeListener();
      return;
    }

    stopWakeListener();
    setHandsFreeListening(true);
    wakeListenerRef.current = createWakeWordListener({
      selectedLanguages,
      shouldKeepListening: () =>
        isWakeWordSupported &&
        handsFreeEnabledRef.current &&
        handsFreePausedRef.current &&
        !isTabHiddenRef.current &&
        !isRecordingRef.current &&
        !isVoiceEditingRef.current &&
        !isBusyRef.current &&
        !isSpeakingRef.current,
      onPermissionDenied: () => {
        handsFreeEnabledRef.current = false;
        handsFreePausedRef.current = false;
        clearHandsFreeInactivityTimer();
        clearHandsFreeAutoListenTimer();
        stopWakeListener();
        setHandsFreeEnabled(false);
        setHandsFreePaused(false);
      },
      onWake: () => {
        stopWakeListener();
        playSoftWakeChime();
        wakeTriggerTimerRef.current = window.setTimeout(() => {
          wakeTriggerTimerRef.current = null;
          if (
            handsFreeEnabledRef.current &&
            handsFreePausedRef.current &&
            !isRecordingRef.current &&
            !isBusyRef.current &&
            !isVoiceEditingRef.current &&
            !isSpeakingRef.current
          ) {
            handleResumeHandsFreeRef.current();
          }
        }, 160);
      },
    });

    return () => {
      stopWakeListener();
    };
  }, [
    clearHandsFreeAutoListenTimer,
    clearHandsFreeInactivityTimer,
    handsFreeEnabled,
    handsFreePaused,
    isBusy,
    isRecording,
    isSpeaking,
    isTabHidden,
    isVoiceEditing,
    isWakeWordSupported,
    selectedLanguages,
    stopWakeListener,
  ]);

  const handleToggleHandsFree = useCallback(async () => {
    if (!isHandsFreeSupported) return;
    if (noisyRoomModeRef.current && !handsFreeEnabledRef.current) return;

    // Turning Hands-free OFF immediately stops listening and returns to Tap mode
    if (handsFreeEnabledRef.current) {
      handsFreeEnabledRef.current = false;
      handsFreePausedRef.current = false;
      handsFreeAwaitingReadyChoiceRef.current = false;
      consecutiveNoSpeechTurnsRef.current = 0;
      clearHandsFreeAutoListenTimer();
      clearHandsFreeInactivityTimer();
      stopWakeListener();
      cancelActiveMicCapture();
      stopSpeaking();
      isSpeakingRef.current = false;
      setIsSpeaking(false);
      setHandsFreeEnabled(false);
      setHandsFreePaused(false);
      setStatusText('Ready to listen');
      return;
    }

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia(
          MIC_AUDIO_CONSTRAINTS
        );
        stream.getTracks().forEach((track) => track.stop());
      } catch {
        switchToTypingFallback(
          'Microphone permission was denied. Switched to the typing box below — you can type your problem instead.'
        );
        return;
      }
    }

    cancelActiveMicCapture();
    clearHandsFreeAutoListenTimer();
    stopWakeListener();
    stopSpeaking();
    isSpeakingRef.current = false;
    setIsSpeaking(false);

    handsFreeEnabledRef.current = true;
    handsFreePausedRef.current = false;
    handsFreeAwaitingReadyChoiceRef.current = false;
    consecutiveNoSpeechTurnsRef.current = 0;
    setHandsFreeEnabled(true);
    setHandsFreePaused(false);
    resetHandsFreeInactivityTimer();

    // Greet aloud in selected language, then start listening right after greeting ends (+ 300ms)
    const primaryLang: LanguageCode = selectedLanguagesRef.current[0] || 'hi';
    const langBcp47 =
      LANGUAGE_OPTIONS_BY_CODE.get(primaryLang)?.bcp47 || 'hi-IN';
    const greeting = getHandsFreeGreeting(primaryLang);
    setStatusText(getMicStateLabel(primaryLang, 'speaking'));
    speakIfEnabled(greeting, langBcp47, `hf-greet:${primaryLang}`, {
      forceSpeak: true,
      autoListenAfter: true,
    });
  }, [
    cancelActiveMicCapture,
    clearHandsFreeAutoListenTimer,
    clearHandsFreeInactivityTimer,
    isHandsFreeSupported,
    resetHandsFreeInactivityTimer,
    speakIfEnabled,
    stopWakeListener,
    switchToTypingFallback,
  ]);

  const handleToggleNoisyRoom = useCallback(() => {
    const next = !noisyRoomModeRef.current;
    noisyRoomModeRef.current = next;
    setNoisyRoomMode(next);
    consecutiveNoiseTurnsRef.current = 0;
    setFallbackNotice(null);
    setShowTemplateFallback(false);

    const primaryLang: LanguageCode = selectedLanguagesRef.current[0] || 'hi';
    if (next) {
      // Turning Noisy room ON disables hands-free auto-listening and switches to hold-to-talk
      handsFreeEnabledRef.current = false;
      handsFreePausedRef.current = false;
      handsFreeAwaitingReadyChoiceRef.current = false;
      consecutiveNoSpeechTurnsRef.current = 0;
      clearHandsFreeAutoListenTimer();
      clearHandsFreeInactivityTimer();
      stopWakeListener();
      cancelActiveMicCapture();
      setHandsFreeEnabled(false);
      setHandsFreePaused(false);
      setStatusText(getHoldToTalkLabel(primaryLang, false));
    } else {
      cancelActiveMicCapture();
      setStatusText('Ready to listen');
    }
  }, [
    cancelActiveMicCapture,
    clearHandsFreeAutoListenTimer,
    clearHandsFreeInactivityTimer,
    stopWakeListener,
  ]);

  const handleToggleLanguage = (code: LanguageCode) => {
    if (languageToastTimerRef.current !== null) {
      window.clearTimeout(languageToastTimerRef.current);
      languageToastTimerRef.current = null;
    }
    setLanguageSwitchToast(null);
    setSelectedLanguages([code]);
    // Picking a language explicitly locks it for the petition
    languageLockedRef.current = true;
    setLanguageLocked(true);
    otherLangStreakRef.current = { lang: null, count: 0 };
    pendingLanguageSwitchRef.current = null;
  };

  const handleUnlockLanguage = () => {
    languageLockedRef.current = false;
    setLanguageLocked(false);
    otherLangStreakRef.current = { lang: null, count: 0 };
    pendingLanguageSwitchRef.current = null;
  };

  const handleToggleSaralMode = useCallback(() => {
    const next = !saralModeRef.current;
    saralModeRef.current = next;
    setSaralMode(next);
    saveSaralMode(next);
    if (!next) {
      resetSaralTurnFlow();
    }
  }, [resetSaralTurnFlow]);

  const handleNewArzi = () => {
    clearDemoTimers();
    clearLetterEditTimer();
    clearHandsFreeAutoListenTimer();
    resetEffortTracking();
    resetSaralTurnFlow();
    resetSubmissionChecklist();
    resetFeedbackFlow();
    lastCommittedLetterRef.current = '';
    lastUserStatementRef.current = '';
    manualLetterLangRef.current = null;
    setManualLetterLang(null);
    languageLockedRef.current = false;
    setLanguageLocked(false);
    otherLangStreakRef.current = { lang: null, count: 0 };
    pendingLanguageSwitchRef.current = null;
    pendingVoiceConfirmRef.current = null;
    consecutiveNoiseTurnsRef.current = 0;
    handsFreeAwaitingReadyChoiceRef.current = false;
    consecutiveNoSpeechTurnsRef.current = 0;
    cancelActiveMicCapture();
    stopSpeaking();
    resetLetterReaderState();

    isRecordingRef.current = false;
    isBusyRef.current = false;
    isSpeakingRef.current = false;
    setIsRecording(false);
    setIsVoiceEditing(false);
    setIsRefiningEdit(false);
    setIsBusy(false);
    setIsSpeaking(false);
    setIsDemoRunning(false);
    setHasDemoSession(false);
    setMessages([]);
    setCaseState(null);
    setExternalLetterSelection(null);
    setFallbackNotice(null);
    setShowTemplateFallback(false);
    setResetSignal((n) => n + 1);
    setStatusText(
      noisyRoomModeRef.current
        ? getHoldToTalkLabel(selectedLanguagesRef.current[0] || 'hi', false)
        : 'Ready to listen'
    );
  };

  const handleRunDemo = () => {
    clearDemoTimers();
    clearLetterEditTimer();
    resetEffortTracking();
    resetSaralTurnFlow();
    resetSubmissionChecklist();
    resetFeedbackFlow();
    startEffortIfNeeded();
    stopSpeaking();
    resetLetterReaderState();
    manualLetterLangRef.current = null;
    setManualLetterLang(null);
    setFallbackNotice(null);
    setShowTemplateFallback(false);
    setIsRecording(false);
    setIsVoiceEditing(false);
    setIsBusy(false);
    setIsDemoRunning(true);
    setHasDemoSession(true);
    setSelectedLanguages(['hi']);
    scrollToConversation();

    const todayDate = formatIndianDate(new Date());
    const demoPartial: CaseState = {
      ...getDemoCasePartial(todayDate),
      letterLanguage: 'en',
      isOfflineEnglishFallback: false,
    };
    const demoReady: CaseState = {
      ...getDemoCaseReady(todayDate),
      letterLanguage: 'en',
      isOfflineEnglishFallback: false,
    };

    const turn1Id = createId('demo-u1');
    incrementEffortVoiceTurn();
    setMessages([
      {
        id: turn1Id,
        role: 'user',
        text: DEMO_CLEAN_TURN_1,
        demoSegments: DEMO_RAW_SEGMENTS,
        fadeFillers: false,
      },
    ]);
    lastCommittedLetterRef.current = demoPartial.letter;
    setCaseState(demoPartial);
    setStatusText('Demo: Cleaning spoken fillers and identifying office…');

    const t1 = window.setTimeout(() => {
      setMessages((prev) =>
        prev.map((m) => (m.id === turn1Id ? { ...m, fadeFillers: true } : m))
      );
    }, 1100);

    const t1Remove = window.setTimeout(() => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === turn1Id
            ? { ...m, demoSegments: undefined, fadeFillers: undefined }
            : m
        )
      );
    }, 1850);

    const t2 = window.setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: createId('demo-a1'),
          role: 'assistant',
          text: DEMO_ARZI_QUESTION,
          language: 'hi-IN',
        },
      ]);
      setStatusText('Demo: Arzi asks only for missing Pension ID & month…');
      speakIfEnabled(DEMO_ARZI_QUESTION, 'hi-IN', 'demo-question');
    }, 2400);

    const t3 = window.setTimeout(() => {
      incrementEffortVoiceTurn();
      setMessages((prev) => [
        ...prev,
        {
          id: createId('demo-u2'),
          role: 'user',
          text: DEMO_USER_ANSWER,
        },
      ]);
      setStatusText('Demo: Adding Pension ID BH-GPL-48213 & July 2026…');
    }, 5200);

    const t4 = window.setTimeout(() => {
      clearLetterEditTimer();
      const effortSpoken = finalizeEffortOnReady(demoReady, 'hi');
      lastCommittedLetterRef.current = demoReady.letter;
      setCaseState(demoReady);
      setMessages((prev) => [
        ...prev,
        {
          id: createId('demo-a2'),
          role: 'assistant',
          text: DEMO_ARZI_FINAL_REPLY,
          language: 'hi-IN',
        },
      ]);
      setStatusText('Demo complete — Letter is READY TO SIGN');
      setIsDemoRunning(false);
      if (saralModeRef.current) {
        saralAwaitingWhatsAppRef.current = true;
        setSaralAwaitingWhatsApp(true);
        speakIfEnabled(
          buildSaralReadySpeechAndReply(demoReady, 'hi'),
          'hi-IN',
          'demo-final-saral'
        );
      } else {
        speakIfEnabled(
          composeReadySpeech(DEMO_ARZI_FINAL_REPLY, effortSpoken),
          'hi-IN',
          'demo-final'
        );
      }
    }, 7000);

    demoTimersRef.current = [t1, t1Remove, t2, t3, t4];
  };

  const plainSummaryForCard = useMemo(() => {
    if (!caseState) return '';
    const spokenLang: LanguageCode =
      selectedLanguages[0] ||
      bcp47ToLanguageCode(caseState.reply_language) ||
      'en';
    const summaryLang = bcp47ToLanguageCode(caseState.reply_language);
    if (caseState.summary_spoken?.trim() && summaryLang === spokenLang) {
      return caseState.summary_spoken.trim();
    }
    return buildLocalizedPlainSummary(caseState, spokenLang);
  }, [caseState, selectedLanguages]);

  const handleStopLetterReading = useCallback(() => {
    if (letterReaderControllerRef.current) {
      letterReaderControllerRef.current.stop();
      letterReaderControllerRef.current = null;
    } else {
      stopSpeaking();
    }
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    setLetterReaderState(null);
  }, []);

  const handlePauseLetterReading = useCallback(() => {
    letterReaderControllerRef.current?.pause();
  }, []);

  const handleResumeLetterReading = useCallback(() => {
    letterReaderControllerRef.current?.resume();
  }, []);

  const handleReadSummaryAloud = useCallback(() => {
    if (!caseState) return;
    setAudioUnavailableNotice(null);
    clearHandsFreeAutoListenTimer();
    stopWakeListener();
    if (isRecordingRef.current) {
      cancelActiveMicCapture();
    }

    const spokenLang: LanguageCode =
      selectedLanguages[0] ||
      bcp47ToLanguageCode(caseState.reply_language) ||
      'hi';
    const spokenBcp47 =
      LANGUAGE_OPTIONS_BY_CODE.get(spokenLang)?.bcp47 || 'hi-IN';

    const rawSummary =
      plainSummaryForCard ||
      buildLocalizedPlainSummary(caseState, spokenLang);
    const simplified = saralModeRef.current
      ? simplifySpeechForSaral(rawSummary, spokenLang)
      : rawSummary;
    const preparedText = prepareTextForSpeech(simplified, spokenLang) || simplified;
    const rawChunks = splitTextIntoSpeechChunks(
      preparedText,
      DEFAULT_MAX_TTS_CHUNK_CHARS
    );
    const chunks = rawChunks.map((text, idx) => ({
      index: idx,
      paragraphIndex: 0,
      text,
    }));

    if (chunks.length === 0) return;

    isSpeakingRef.current = true;
    setIsSpeaking(true);
    const controller = startChunkedGeminiReader({
      chunks,
      totalParagraphs: 1,
      lang: spokenBcp47,
      cacheKeyPrefix: `summary:${caseState.doc_type}:${spokenLang}:${preparedText.length}:${preparedText.slice(0, 60)}`,
      useGemini: canUseGeminiTts,
      slow: saralModeRef.current,
      mode: 'summary',
      onStateChange: (nextState) => {
        setLetterReaderState(nextState.status === 'idle' ? null : nextState);
        const speakingNow =
          nextState.status === 'playing' || nextState.status === 'loading';
        isSpeakingRef.current = speakingNow;
        setIsSpeaking(speakingNow);
      },
      onEnd: () => {
        if (letterReaderControllerRef.current === controller) {
          letterReaderControllerRef.current = null;
        }
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        setLetterReaderState(null);
      },
      onNoVoiceAvailable: () => {
        setAudioUnavailableNotice(AUDIO_UNAVAILABLE_NOTICE);
      },
    });
    letterReaderControllerRef.current = controller;
  }, [
    canUseGeminiTts,
    cancelActiveMicCapture,
    caseState,
    clearHandsFreeAutoListenTimer,
    plainSummaryForCard,
    selectedLanguages,
    stopWakeListener,
  ]);

  const handleReadLetterAloud = useCallback(() => {
    if (!caseState) return;
    readFullLetterNextRef.current = false;

    // If no letter text exists yet, read the plain summary in the user's spoken language
    if (!caseState.letter.trim()) {
      handleReadSummaryAloud();
      return;
    }

    setAudioUnavailableNotice(null);
    clearHandsFreeAutoListenTimer();
    stopWakeListener();
    if (isRecordingRef.current) {
      cancelActiveMicCapture();
    }

    const letterLang: LanguageCode =
      caseState.letterLanguage ||
      detectLanguageFromText(caseState.letter) ||
      activeLetterLanguage ||
      'en';
    const letterBcp47 = getLetterLanguageMeta(letterLang).bcp47;

    // Prepare audio-only speech chunks (~400 chars max per paragraph) without ever mutating caseState.letter
    const prepared = prepareLetterForSpeech(
      caseState.letter,
      letterLang,
      DEFAULT_MAX_TTS_CHUNK_CHARS
    );
    if (prepared.chunks.length === 0) {
      handleReadSummaryAloud();
      return;
    }

    isSpeakingRef.current = true;
    setIsSpeaking(true);
    const controller = startChunkedGeminiReader({
      chunks: prepared.chunks,
      totalParagraphs: prepared.paragraphs.length,
      lang: letterBcp47,
      cacheKeyPrefix: `full-letter:${letterLang}:${caseState.doc_type}:${caseState.letter.length}:${caseState.letter.slice(0, 60)}`,
      useGemini: canUseGeminiTts,
      slow: saralModeRef.current,
      mode: 'letter',
      onStateChange: (nextState) => {
        setLetterReaderState(nextState.status === 'idle' ? null : nextState);
        const speakingNow =
          nextState.status === 'playing' || nextState.status === 'loading';
        isSpeakingRef.current = speakingNow;
        setIsSpeaking(speakingNow);
      },
      onEnd: () => {
        if (letterReaderControllerRef.current === controller) {
          letterReaderControllerRef.current = null;
        }
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        setLetterReaderState(null);
      },
      onNoVoiceAvailable: () => {
        setAudioUnavailableNotice(AUDIO_UNAVAILABLE_NOTICE);
      },
    });
    letterReaderControllerRef.current = controller;
  }, [
    activeLetterLanguage,
    canUseGeminiTts,
    cancelActiveMicCapture,
    caseState,
    clearHandsFreeAutoListenTimer,
    handleReadSummaryAloud,
    stopWakeListener,
  ]);

  const handleSelectLetterLanguage = useCallback(
    async (targetLang: LanguageCode) => {
      manualLetterLangRef.current = targetLang;
      setManualLetterLang(targetLang);

      if (!caseState?.letter?.trim()) return;

      if (targetLang === 'en' && caseState.letterSource === 'template') {
        const rebuilt = buildTemplateLetter(
          caseState.doc_type,
          caseState.authority,
          caseState.fields,
          formatIndianDate(new Date())
        );
        lastCommittedLetterRef.current = rebuilt;
        setCaseState((prev) =>
          prev
            ? {
                ...prev,
                letter: rebuilt,
                letterLanguage: 'en',
                isOfflineEnglishFallback: !hasGemini,
              }
            : prev
        );
        return;
      }

      if (!hasGemini) {
        if (targetLang !== 'en') {
          setCaseState((prev) =>
            prev
              ? {
                  ...prev,
                  letterLanguage: 'en',
                  isOfflineEnglishFallback: true,
                }
              : prev
          );
        }
        return;
      }

      if (
        caseState.letterLanguage === targetLang &&
        !caseState.isOfflineEnglishFallback
      ) {
        return;
      }

      setIsTranslatingLetter(true);
      try {
        const translated = await translateLetterWithGemini({
          letter: caseState.letter,
          targetLang,
          fields: caseState.fields,
          userMessages: userTextsForLetterLang,
          docType: caseState.doc_type,
          todayDate: formatLocalizedDate(new Date(), targetLang),
        });
        if (translated) {
          lastCommittedLetterRef.current = translated;
          setCaseState((prev) =>
            prev
              ? {
                  ...prev,
                  letter: translated,
                  letterLanguage: targetLang,
                  isOfflineEnglishFallback: false,
                }
              : prev
          );
        }
      } catch {
        // Preserve existing letter silently on transient network error
      } finally {
        setIsTranslatingLetter(false);
      }
    },
    [caseState, hasGemini, translateLetterWithGemini, userTextsForLetterLang]
  );

  const handleToggleChecklistItem = useCallback((key: SubmissionChecklistKey) => {
    setSubmissionChecklist((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      submissionChecklistRef.current = next;
      return next;
    });
  }, []);

  const handleReadSubmissionGuideAloud = useCallback(() => {
    if (!caseState) return;
    setAudioUnavailableNotice(null);
    clearHandsFreeAutoListenTimer();
    stopWakeListener();
    if (isRecordingRef.current) {
      cancelActiveMicCapture();
    }

    const langCode: LanguageCode =
      selectedLanguages[0] ||
      bcp47ToLanguageCode(caseState.reply_language) ||
      'hi';
    const bcp47 =
      LANGUAGE_OPTIONS_BY_CODE.get(langCode)?.bcp47 ||
      caseState.reply_language ||
      'hi-IN';
    const guidance = buildSubmissionGuidance(caseState, userTextsForLetterLang);
    const rawScript = buildSubmissionSpokenScript(
      guidance,
      langCode,
      submissionChecklistRef.current
    );
    const simplified = saralModeRef.current
      ? simplifySpeechForSaral(rawScript, langCode)
      : rawScript;
    const preparedText = prepareTextForSpeech(simplified, langCode) || simplified;
    const rawChunks = splitTextIntoSpeechChunks(
      preparedText,
      DEFAULT_MAX_TTS_CHUNK_CHARS
    );
    const chunks = rawChunks.map((text, idx) => ({
      index: idx,
      paragraphIndex: 0,
      text,
    }));

    if (chunks.length === 0) return;

    letterReaderControllerRef.current = null;
    setLetterReaderState(null);
    isSpeakingRef.current = true;
    setIsSpeaking(true);
    const controller = startChunkedGeminiReader({
      chunks,
      totalParagraphs: 1,
      lang: bcp47,
      cacheKeyPrefix: `submit-guide:${caseState.doc_type}:${langCode}:${saralModeRef.current ? 'saral' : 'std'}:${preparedText.length}`,
      useGemini: canUseGeminiTts,
      slow: saralModeRef.current,
      mode: 'guide',
      onStateChange: (nextState) => {
        const speakingNow =
          nextState.status === 'playing' || nextState.status === 'loading';
        isSpeakingRef.current = speakingNow;
        setIsSpeaking(speakingNow);
      },
      onEnd: () => {
        if (letterReaderControllerRef.current === controller) {
          letterReaderControllerRef.current = null;
        }
        isSpeakingRef.current = false;
        setIsSpeaking(false);
      },
      onNoVoiceAvailable: () => {
        setAudioUnavailableNotice(AUDIO_UNAVAILABLE_NOTICE);
      },
    });
    letterReaderControllerRef.current = controller;
  }, [
    canUseGeminiTts,
    cancelActiveMicCapture,
    caseState,
    clearHandsFreeAutoListenTimer,
    selectedLanguages,
    stopWakeListener,
    userTextsForLetterLang,
  ]);

  const handleRecordSubmitted = useCallback(
    (channel: 'pdf' | 'whatsapp' = 'whatsapp') => {
      if (!caseState || !caseState.letter.trim()) return;
      saralAwaitingWhatsAppRef.current = false;
      setSaralAwaitingWhatsApp(false);
      setApplications((prev) => {
        const { list } = upsertSubmittedApplication(
          prev,
          caseState,
          hasDemoSession
        );
        saveApplications(list);
        return list;
      });

      if (!feedbackPromptedRef.current) {
        feedbackPromptedRef.current = true;
        awaitingFeedbackRef.current = true;
        const langCode: LanguageCode =
          selectedLanguages[0] ||
          bcp47ToLanguageCode(caseState.reply_language) ||
          'hi';
        const bcp47 =
          LANGUAGE_OPTIONS_BY_CODE.get(langCode)?.bcp47 ||
          caseState.reply_language ||
          'hi-IN';
        const rawPrompt = buildFeedbackPrompt(langCode);
        const promptText = saralModeRef.current
          ? simplifySpeechForSaral(rawPrompt, langCode)
          : rawPrompt;
        const replyId = createId('arzi-feedback-ask');

        setMessages((prev) => [
          ...prev,
          {
            id: replyId,
            role: 'assistant',
            text: promptText,
            language: bcp47,
            status: 'sent',
          },
        ]);
        setStatusText("Saved — tap the mic to share feedback or say 'all good'");

        const speakQuestion = () => {
          setIsSpeaking(true);
          speakWithGemini({
            text: prepareTextForSpeech(promptText, langCode) || promptText,
            lang: bcp47,
            cacheKey: `fb-ask:${langCode}:${saralModeRef.current ? 'saral' : 'std'}`,
            useGemini: canUseGeminiTts,
            slow: saralModeRef.current,
            mode: 'chat',
            onEnd: () => setIsSpeaking(false),
          });
        };

        if (channel === 'pdf') {
          if (feedbackTimerRef.current !== null) {
            window.clearTimeout(feedbackTimerRef.current);
          }
          feedbackTimerRef.current = window.setTimeout(() => {
            feedbackTimerRef.current = null;
            speakQuestion();
          }, 150);
        } else {
          speakQuestion();
        }
        return;
      }

      setStatusText('Saved to My applications (Submitted)');
    },
    [canUseGeminiTts, caseState, hasDemoSession, selectedLanguages]
  );

  const handleOpenApplication = useCallback(
    (app: SavedApplication) => {
      clearDemoTimers();
      clearLetterEditTimer();
      resetEffortTracking();
      resetSaralTurnFlow();
      resetSubmissionChecklist();
      resetFeedbackFlow();
      stopSpeaking();
      resetLetterReaderState();
      setIsSpeaking(false);
      setIsDemoRunning(false);
      setApplicationsOpen(false);

      const loadedCase: CaseState = {
        doc_type: app.doc_type,
        authority: app.authority,
        fields: app.fields,
        missing: [],
        ready: true,
        letter: app.letter,
        summary_spoken: app.summary_spoken,
        reply_language: app.reply_language || 'hi-IN',
      };
      lastCommittedLetterRef.current = loadedCase.letter;
      setCaseState(loadedCase);
      setMessages([
        {
          id: createId('arzi-load'),
          role: 'assistant',
          text: `Opened your saved application to ${app.authority} (${app.dateLabel}). You can listen to it, edit it by voice, or download it again.`,
          language: loadedCase.reply_language,
          status: 'sent',
        },
      ]);
      setStatusText('Loaded saved application');
      scrollToWorkspace();
    },
    [clearDemoTimers, clearLetterEditTimer, resetEffortTracking]
  );

  const handleDeleteApplication = useCallback((id: string) => {
    setApplications((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveApplications(next);
      return next;
    });
  }, []);

  const handleSimulateThirtyDays = useCallback(() => {
    setApplications((prev) => {
      const next = simulateThirtyDaysElapsed(prev);
      saveApplications(next);
      return next;
    });
  }, []);

  const handleStartFollowUp = useCallback(
    async (app: SavedApplication) => {
      clearDemoTimers();
      clearLetterEditTimer();
      resetEffortTracking();
      resetSaralTurnFlow();
      resetSubmissionChecklist();
      resetFeedbackFlow();
      startEffortIfNeeded();
      stopSpeaking();
      resetLetterReaderState();
      setIsSpeaking(false);
      setIsDemoRunning(false);
      setApplicationsOpen(false);
      setFallbackNotice(null);
      setShowTemplateFallback(false);
      scrollToWorkspace();

      const todayDate = formatIndianDate(new Date());
      setApplications((prev) => {
        const next = prev.map((item) =>
          item.id === app.id
            ? {
                ...item,
                status: 'Follow-up drafted' as const,
                followUpStage: (item.followUpStage || 0) + 1,
              }
            : item
        );
        saveApplications(next);
        return next;
      });

      if (!hasGemini) {
        const offline = buildOfflineFollowUp(app, todayDate);
        const effortLang =
          bcp47ToLanguageCode(offline.caseState.reply_language) ||
          selectedLanguages[0] ||
          'hi';
        const effortSpoken = finalizeEffortOnReady(offline.caseState, effortLang);
        lastCommittedLetterRef.current = offline.caseState.letter;
        setCaseState(offline.caseState);
        const replyId = createId('arzi-followup');
        setMessages([
          {
            id: createId('user-followup'),
            role: 'user',
            text: offline.userText,
            status: 'sent',
          },
          {
            id: replyId,
            role: 'assistant',
            text: offline.assistantReply,
            language: offline.caseState.reply_language,
            status: 'sent',
          },
        ]);
        setStatusText('Follow-up letter ready to sign');
        speakIfEnabled(
          composeReadySpeech(offline.assistantReply, effortSpoken),
          offline.caseState.reply_language,
          replyId
        );
        return;
      }

      const seedCase: CaseState = {
        doc_type: app.doc_type,
        authority: app.authority,
        fields: app.fields,
        missing: [],
        ready: false,
        letter: app.letter,
        summary_spoken: app.summary_spoken,
        reply_language: app.reply_language || 'hi-IN',
      };
      const userId = createId('user-followup');
      const pendingAssistantId = createId('arzi-followup-pending');
      const userPrompt = buildFollowUpUserPrompt(app, todayDate);
      const userMsg: ChatMessage = {
        id: userId,
        role: 'user',
        text: userPrompt,
        status: 'sending',
      };
      const optimisticAssistant: ChatMessage = {
        id: pendingAssistantId,
        role: 'assistant',
        text:
          app.doc_type === 'rti_application'
            ? 'Drafting your RTI First Appeal under Section 19(1)…'
            : 'Drafting your reminder letter to the next higher officer…',
        isOptimistic: true,
        status: 'sending',
      };

      setCaseState(seedCase);
      setMessages([userMsg, optimisticAssistant]);
      setIsBusy(true);
      setStatusText('Writing your letter…');
      speakOneMoment(
        bcp47ToLanguageCode(app.reply_language) || selectedLanguages[0] || 'hi'
      );

      try {
        await runGeminiThink(userMsg, [], seedCase, pendingAssistantId, true);
      } catch {
        // Fall back seamlessly to local template if live Gemini call fails
        const offline = buildOfflineFollowUp(app, todayDate);
        const effortLang =
          bcp47ToLanguageCode(offline.caseState.reply_language) ||
          selectedLanguages[0] ||
          'hi';
        const effortSpoken = finalizeEffortOnReady(offline.caseState, effortLang);
        lastCommittedLetterRef.current = offline.caseState.letter;
        setCaseState(offline.caseState);
        const replyId = createId('arzi-followup-fallback');
        setMessages([
          { ...userMsg, isOptimistic: false, status: 'sent' },
          {
            id: replyId,
            role: 'assistant',
            text: offline.assistantReply,
            language: offline.caseState.reply_language,
            status: 'sent',
          },
        ]);
        setStatusText('Follow-up letter ready to sign');
        speakIfEnabled(
          composeReadySpeech(offline.assistantReply, effortSpoken),
          offline.caseState.reply_language,
          replyId
        );
      } finally {
        setIsBusy(false);
      }
    },
    [
      clearDemoTimers,
      clearLetterEditTimer,
      composeReadySpeech,
      finalizeEffortOnReady,
      hasGemini,
      resetEffortTracking,
      runGeminiThink,
      selectedLanguages,
      speakIfEnabled,
      speakOneMoment,
      startEffortIfNeeded,
    ]
  );

  const handleSaveSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const underHoodEffortLine = readyEffortSnapshot
    ? readyEffortSnapshot.headline
    : effortStartedAtRef.current !== null
      ? formatEffortHeadline(
          Math.max(0, Date.now() - effortStartedAtRef.current),
          effortTapCount,
          effortVoiceTurns
        )
      : null;

  const handleCloseFeedbackLog = useCallback(() => {
    if (typeof window !== 'undefined') {
      if (window.history?.replaceState) {
        window.history.replaceState(
          null,
          '',
          window.location.pathname + window.location.search
        );
      } else {
        window.location.hash = '';
      }
    }
    setShowFeedbackLog(false);
  }, []);

  if (showFeedbackLog) {
    return (
      <Suspense
        fallback={
          <div
            role="status"
            className="flex min-h-screen items-center justify-center bg-[#f6f1e7] text-sm font-semibold text-[#1d2a4d]"
          >
            Loading feedback log…
          </div>
        }
      >
        <FeedbackLogView onBack={handleCloseFeedbackLog} />
      </Suspense>
    );
  }

  const isMobileLetterReady = Boolean(
    caseState?.ready && caseState.letter.trim()
  );
  const showMobileProgressBar =
    isRecording || isBusy || messages.length > 0 || Boolean(caseState);
  const mobileFilledCount = mobileProgressValidation.requiredFilled.length;
  const mobileTotalCount = Math.max(1, mobileProgressValidation.requiredTotal);

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <a
        href="#main-content"
        className="no-print sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-xl focus:bg-[#1d2a4d] focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>
      <Header
        language={currentLanguage}
        isDemoRunning={isDemoRunning}
        applicationsCount={applications.length}
        canInstallPwa={isInstallable}
        onRunDemo={handleRunDemo}
        onNewArzi={handleNewArzi}
        onOpenApplications={() => setApplicationsOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onInstallPwa={() => {
          void installPwa();
        }}
      />

      <main
        id="main-content"
        tabIndex={-1}
        className={`mx-auto w-full max-w-7xl flex-1 px-4 py-5 outline-none sm:px-6 sm:py-6 ${
          showMobileProgressBar ? 'pb-24 md:pb-6' : ''
        }`}
      >
        <HeroShowcase
          language={currentLanguage}
          rotateHeading={currentLanguage === 'en' && !languageLocked}
          onStartSpeaking={handleHeroStartSpeaking}
          onRunDemo={handleRunDemo}
        />

        <div
          ref={workspaceRef}
          onClickCapture={handleWorkspaceClickCapture}
          className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
        >
          <div
            ref={conversationPanelRef}
            className="min-w-0 scroll-mt-24 lg:col-span-5"
          >
            <ConversationPanel
              selectedLanguages={selectedLanguages}
              onToggleLanguage={handleToggleLanguage}
              languageLocked={languageLocked}
              onUnlockLanguage={handleUnlockLanguage}
              languageSwitchToast={languageSwitchToast}
              messages={messages}
              isRecording={isRecording}
              isBusy={isBusy}
              isSpeaking={isSpeaking}
              statusText={
                statusText === 'Ready to listen' ? ui.readyToListen : statusText
              }
              fallbackNotice={fallbackNotice}
              showTemplateFallback={showTemplateFallback}
              onToggleMic={handleToggleMic}
              onHoldMicStart={() => {
                void handleHoldMicStart();
              }}
              onHoldMicEnd={() => {
                void handleHoldMicEnd();
              }}
              onSendText={(text) => {
                void handleUserUtterance(text, undefined, 'text');
              }}
              onRetryMessage={handleRetryMessage}
              onUseTemplateFallback={handleUseTemplateFallback}
              onStopSpeaking={() => {
                clearHandsFreeAutoListenTimer();
                handleStopLetterReading();
                if (handsFreeEnabledRef.current && !handsFreePausedRef.current) {
                  pauseHandsFreeLoop(ui.pausedPrompt);
                }
              }}
              focusTypingSignal={focusTypingSignal}
              resetSignal={resetSignal}
              isHandsFreeSupported={isHandsFreeSupported}
              handsFreeEnabled={handsFreeEnabled}
              handsFreePaused={handsFreePaused}
              handsFreeListening={handsFreeListening}
              onToggleHandsFree={() => {
                void handleToggleHandsFree();
              }}
              onResumeHandsFree={handleResumeHandsFree}
              noisyRoomMode={noisyRoomMode}
              onToggleNoisyRoom={handleToggleNoisyRoom}
              saralMode={saralMode}
              onToggleSaralMode={handleToggleSaralMode}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
            <div ref={caseCardRef} className="scroll-mt-24">
              <CaseCard
                language={currentLanguage}
                caseState={caseState}
                dictionaryContext={dictionaryContext}
                userTexts={userTextsForLetterLang}
                effortLine={underHoodEffortLine}
                saralMode={saralMode}
                helperDemoView={Boolean(settings.helperDemoView)}
              />
            </div>
            <div ref={letterCardRef} className="scroll-mt-24">
              <LetterCard
                letter={caseState?.letter || ''}
                summarySpoken={caseState?.summary_spoken || ''}
                plainSummaryText={plainSummaryForCard}
                replyLanguage={
                  caseState?.reply_language ||
                  LANGUAGE_OPTIONS_BY_CODE.get(currentLanguage)?.bcp47 ||
                  'en-IN'
                }
                selectedLanguage={currentLanguage}
                activeLetterLanguage={activeLetterLanguage}
                stateOfficialLanguage={stateOfficialLanguage}
                isOfflineEnglishFallback={Boolean(caseState?.isOfflineEnglishFallback)}
                isTranslatingLetter={isTranslatingLetter}
                needsCscVerificationNote={Boolean(resolvedRouting?.needsCscVerificationNote)}
                letterSource={caseState?.letterSource}
                isReady={Boolean(caseState?.ready)}
                isVoiceEditing={isVoiceEditing}
                isRefiningEdit={isRefiningEdit}
                isBusy={isBusy}
                externalSelection={externalLetterSelection}
                effortSnapshot={readyEffortSnapshot}
                saralMode={saralMode}
                readerState={letterReaderState}
                audioUnavailableNotice={audioUnavailableNotice}
                onChangeLetter={handleManualLetterChange}
                onSelectLetterLanguage={(lang) => {
                  void handleSelectLetterLanguage(lang);
                }}
                onReadAloud={handleReadLetterAloud}
                onReadSummary={handleReadSummaryAloud}
                onPauseReading={handlePauseLetterReading}
                onResumeReading={handleResumeLetterReading}
                onStopReading={handleStopLetterReading}
                onToggleVoiceEdit={handleToggleVoiceEdit}
                onRecordSubmitted={handleRecordSubmitted}
              />
            </div>
            {caseState?.ready && caseState.letter.trim() && (
              <WhereToSubmitCard
                caseState={caseState}
                userTexts={userTextsForLetterLang}
                selectedLanguage={currentLanguage}
                checklist={submissionChecklist}
                onToggleChecklistItem={handleToggleChecklistItem}
                onReadAloud={handleReadSubmissionGuideAloud}
              />
            )}
          </div>
        </div>

        <StorySections
          onStartSpeaking={handleHeroStartSpeaking}
          onRunDemo={handleRunDemo}
        />
      </main>

      {/* Mobile (<768px) Sticky Live Progress Bar */}
      {showMobileProgressBar && (
        <div className="no-print fixed inset-x-3 bottom-3 z-40 md:hidden">
          {isMobileLetterReady ? (
            <button
              type="button"
              data-testid="mobile-live-progress-bar"
              data-progress-state="ready"
              onClick={() => {
                handleReadSummaryAloud();
                letterCardRef.current?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'nearest',
                });
              }}
              className="arzi-fade-in flex min-h-[50px] w-full items-center justify-between gap-3 rounded-2xl border-2 border-white/80 bg-[#166534] px-4 py-2.5 text-sm font-bold text-white shadow-xl transition-transform active:scale-[0.99]"
            >
              <span className="inline-flex items-center gap-2">
                <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Letter ready · Listen</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 opacity-90" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              data-testid="mobile-live-progress-bar"
              data-progress-state="progress"
              onClick={scrollToCaseFile}
              className="arzi-fade-in flex min-h-[50px] w-full items-center justify-between gap-3 rounded-2xl border-2 border-white/80 bg-[#1d2a4d] px-4 py-2.5 text-sm font-bold text-white shadow-xl transition-transform active:scale-[0.99]"
            >
              <span className="tabular-nums">
                Case file · {mobileFilledCount}/{mobileTotalCount} ✓ · Ready soon
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 opacity-90" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      <ApplicationsDrawer
        open={applicationsOpen}
        applications={applications}
        isDemoMode={hasDemoSession}
        isBusy={isBusy}
        onClose={() => setApplicationsOpen(false)}
        onOpenApplication={handleOpenApplication}
        onStartFollowUp={(app) => {
          void handleStartFollowUp(app);
        }}
        onDeleteApplication={handleDeleteApplication}
        onSimulateThirtyDays={handleSimulateThirtyDays}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        activeEngineLabel={activeEngineLabel}
        onSave={handleSaveSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
