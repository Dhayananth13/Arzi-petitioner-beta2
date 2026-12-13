import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Send,
  Volume2,
  RotateCcw,
  FileText,
  Loader2,
  ChevronDown,
  ChevronUp,
  Lock,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  ChatMessage,
  DocType,
  LANGUAGE_OPTIONS,
  LANGUAGE_OPTIONS_BY_CODE,
  LanguageCode,
  PRIMARY_LANGUAGE_CODES,
  isRtlText,
  isUrduLanguage,
} from '../types';
import { TEMPLATE_FALLBACK_OPTIONS } from '../utils/templates';
import { getMicStateLabel, MicVisualState } from '../utils/voiceCommands';
import { getHoldToTalkLabel } from '../utils/voiceGuard';
import { getUiStrings } from '../utils/uiStrings';

interface ConversationPanelProps {
  selectedLanguages: LanguageCode[];
  onToggleLanguage: (code: LanguageCode) => void;
  languageLocked?: boolean;
  onUnlockLanguage?: () => void;
  languageSwitchToast?: string | null;
  messages: ChatMessage[];
  isRecording: boolean;
  isBusy: boolean;
  isSpeaking: boolean;
  statusText: string;
  fallbackNotice: string | null;
  showTemplateFallback?: boolean;
  onToggleMic: () => void;
  onHoldMicStart?: () => void;
  onHoldMicEnd?: () => void;
  onSendText: (text: string) => void;
  onRetryMessage?: (msg: ChatMessage) => void;
  onUseTemplateFallback?: (docType?: DocType) => void;
  onStopSpeaking: () => void;
  focusTypingSignal?: number;
  resetSignal?: number;
  isHandsFreeSupported?: boolean;
  handsFreeEnabled?: boolean;
  handsFreePaused?: boolean;
  handsFreeListening?: boolean;
  onToggleHandsFree?: () => void;
  onResumeHandsFree?: () => void;
  noisyRoomMode?: boolean;
  onToggleNoisyRoom?: () => void;
  saralMode?: boolean;
  onToggleSaralMode?: () => void;
}

export function ConversationPanel({
  selectedLanguages,
  onToggleLanguage,
  languageLocked = false,
  onUnlockLanguage,
  languageSwitchToast = null,
  messages,
  isRecording,
  isBusy,
  isSpeaking,
  statusText,
  fallbackNotice,
  showTemplateFallback = false,
  onToggleMic,
  onHoldMicStart,
  onHoldMicEnd,
  onSendText,
  onRetryMessage,
  onUseTemplateFallback,
  onStopSpeaking,
  focusTypingSignal = 0,
  resetSignal = 0,
  isHandsFreeSupported = false,
  handsFreeEnabled = false,
  handsFreePaused = false,
  handsFreeListening = false,
  onToggleHandsFree,
  onResumeHandsFree,
  noisyRoomMode = false,
  onToggleNoisyRoom,
  saralMode = false,
  onToggleSaralMode,
}: ConversationPanelProps) {
  const [typedInput, setTypedInput] = useState('');
  const [highlightTypingBox, setHighlightTypingBox] = useState(false);
  const [moreLanguagesOpen, setMoreLanguagesOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const threadRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const optionsContainerRef = useRef<HTMLDivElement | null>(null);
  const lastFocusedReplyIdRef = useRef<string | null>(null);
  const primaryLangCode: LanguageCode = selectedLanguages[0] || 'en';
  const primaryLangOption = LANGUAGE_OPTIONS_BY_CODE.get(primaryLangCode);
  const ui = getUiStrings(primaryLangCode);
  const rtl = isUrduLanguage(primaryLangCode);
  const micVisualState: MicVisualState = isRecording
    ? 'listening'
    : isBusy
      ? 'thinking'
      : isSpeaking
        ? 'speaking'
        : 'idle';
  const micStateLabel =
    noisyRoomMode && (micVisualState === 'idle' || micVisualState === 'listening')
      ? getHoldToTalkLabel(primaryLangCode, micVisualState === 'listening')
      : getMicStateLabel(primaryLangCode, micVisualState);

  const hasAdvancedOptions = Boolean(
    (isHandsFreeSupported && onToggleHandsFree) ||
      onToggleNoisyRoom ||
      onToggleSaralMode
  );
  const activeOptionsCount =
    (handsFreeEnabled ? 1 : 0) +
    (noisyRoomMode ? 1 : 0) +
    (saralMode ? 1 : 0);

  const visibleChipLanguages = useMemo(() => {
    const primaryList = PRIMARY_LANGUAGE_CODES.map((code) =>
      LANGUAGE_OPTIONS_BY_CODE.get(code)
    ).filter((opt): opt is NonNullable<typeof opt> => Boolean(opt));
    if (
      primaryLangOption &&
      !PRIMARY_LANGUAGE_CODES.includes(primaryLangCode)
    ) {
      return [...primaryList, primaryLangOption];
    }
    return primaryList;
  }, [primaryLangCode, primaryLangOption]);

  const visibleMessages = useMemo(
    () => messages.filter((m) => !m.hiddenInChat),
    [messages]
  );

  useEffect(() => {
    const el = threadRef.current;
    if (!el || visibleMessages.length === 0) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [visibleMessages, isBusy]);

  // Dismiss Options sheet on outside click or Escape
  useEffect(() => {
    if (!optionsOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        optionsContainerRef.current &&
        !optionsContainerRef.current.contains(e.target as Node)
      ) {
        setOptionsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOptionsOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [optionsOpen]);

  // Auto-grow Flow-ready textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 84), 200)}px`;
  }, [typedInput]);

  // Auto-focus Flow-ready textarea after each completed Arzi reply
  useEffect(() => {
    if (isRecording || isBusy) return;
    const latestAssistant = [...visibleMessages]
      .reverse()
      .find((m) => m.role === 'assistant' && !m.isEditNote && !m.isOptimistic);

    if (
      latestAssistant &&
      latestAssistant.id !== lastFocusedReplyIdRef.current
    ) {
      lastFocusedReplyIdRef.current = latestAssistant.id;
      if (typeof document !== 'undefined' && !document.querySelector('[role="dialog"]')) {
        textareaRef.current?.focus({ preventScroll: true });
      }
    }
  }, [visibleMessages, isRecording, isBusy]);

  // Automatically switch focus to typing box when microphone is denied or unavailable
  useEffect(() => {
    if (focusTypingSignal === 0) return;
    setHighlightTypingBox(true);
    const el = textareaRef.current;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus();
    }
    const timer = window.setTimeout(() => setHighlightTypingBox(false), 2500);
    return () => window.clearTimeout(timer);
  }, [focusTypingSignal]);

  // Clear unsent typed input when user clicks "Start new petition"
  useEffect(() => {
    if (resetSignal === 0) return;
    setTypedInput('');
    setHighlightTypingBox(false);
    setOptionsOpen(false);
  }, [resetSignal]);

  const submitMessage = () => {
    const trimmed = typedInput.trim();
    if (!trimmed || isBusy || isRecording) return;
    setTypedInput('');
    onSendText(trimmed);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitMessage();
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submitMessage();
    }
  };

  const mobileLanguageLabel =
    primaryLangOption?.nativeName || primaryLangOption?.name || 'English';

  return (
    <section
      aria-label="Voice conversation"
      className="no-print flex flex-col rounded-2xl border-2 border-[#1d2a4d]/15 bg-[#fffdf8] shadow-sm"
    >
      {/* Language Selector: single compact chip on mobile (<768px), full chips on desktop */}
      <div className="order-2 border-t border-[#1d2a4d]/10 p-4 md:order-1 md:border-b md:border-t-0">
        {/* Mobile (<768px): single "Language: English ▾" chip */}
        <div className="flex flex-wrap items-center justify-between gap-2 md:hidden">
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              data-testid="mobile-language-chip"
              aria-expanded={moreLanguagesOpen}
              onClick={() => setMoreLanguagesOpen((prev) => !prev)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-2 border-[#1d2a4d]/25 bg-[#f6f1e7] px-3.5 py-2 text-sm font-semibold text-[#1d2a4d] transition-colors hover:border-[#1d2a4d]"
            >
              <span>
                Language:{' '}
                <strong dir={primaryLangOption?.rtl ? 'rtl' : undefined}>
                  {mobileLanguageLabel}
                </strong>
              </span>
              {moreLanguagesOpen ? (
                <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
            </button>
            {languageLocked && onUnlockLanguage && (
              <button
                type="button"
                data-testid="mobile-language-lock-toggle"
                onClick={onUnlockLanguage}
                aria-label={ui.unlockLanguageAria}
                title={ui.unlockLanguageAria}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border-2 border-[#1d2a4d] bg-[#1d2a4d] text-white transition-colors hover:bg-[#141e38]"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {isSpeaking && (
            <button
              type="button"
              onClick={onStopSpeaking}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#1d2a4d]/10 px-3.5 py-2 text-sm font-semibold text-[#1d2a4d] hover:bg-[#1d2a4d]/20"
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              <span dir={rtl ? 'rtl' : undefined}>{ui.stopVoice}</span>
            </button>
          )}
        </div>

        {/* Desktop (>=768px): heading + primary chips + More languages */}
        <div className="hidden md:block">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2
              data-testid="speak-in-heading"
              dir={rtl ? 'rtl' : undefined}
              className="font-heading text-sm font-bold uppercase tracking-wider text-[#1d2a4d]/85"
            >
              {ui.speakIn}
            </h2>
            {isSpeaking && (
              <button
                type="button"
                onClick={onStopSpeaking}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#1d2a4d]/10 px-3 py-1.5 text-sm font-semibold text-[#1d2a4d] hover:bg-[#1d2a4d]/20"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                <span dir={rtl ? 'rtl' : undefined}>{ui.stopVoice}</span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {visibleChipLanguages.map((lang) => {
              const active = primaryLangCode === lang.code;
              if (active && languageLocked && onUnlockLanguage) {
                return (
                  <div
                    key={lang.code}
                    className="inline-flex min-h-[44px] items-center rounded-xl border-2 border-[#1d2a4d] bg-[#1d2a4d] text-white transition-colors"
                  >
                    <button
                      type="button"
                      data-testid={`lang-chip-${lang.code}`}
                      onClick={() => {
                        onToggleLanguage(lang.code);
                        setMoreLanguagesOpen(false);
                      }}
                      aria-pressed={true}
                      className="min-h-[40px] py-2 pl-3.5 pr-1.5 text-sm font-semibold whitespace-nowrap"
                    >
                      <span dir={lang.rtl ? 'rtl' : undefined}>{lang.nativeName}</span>
                      {lang.nativeName !== lang.name && (
                        <span className="ml-1.5 text-xs text-white/85">
                          {lang.name}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      data-testid="language-lock-toggle"
                      onClick={onUnlockLanguage}
                      aria-label={ui.unlockLanguageAria}
                      title={ui.unlockLanguageAria}
                      className="mr-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 text-white transition-colors hover:bg-white/25"
                    >
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              }
              return (
                <button
                  key={lang.code}
                  type="button"
                  data-testid={`lang-chip-${lang.code}`}
                  onClick={() => {
                    onToggleLanguage(lang.code);
                    setMoreLanguagesOpen(false);
                  }}
                  aria-pressed={active}
                  className={`min-h-[44px] rounded-xl border-2 px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[#1d2a4d] bg-[#1d2a4d] text-white'
                      : 'border-[#1d2a4d]/20 bg-[#f6f1e7] text-[#1d2a4d] hover:border-[#1d2a4d]/50'
                  }`}
                >
                  <span dir={lang.rtl ? 'rtl' : undefined}>{lang.nativeName}</span>
                  {lang.nativeName !== lang.name && (
                    <span
                      className={`ml-1.5 text-xs ${
                        active ? 'text-white/85' : 'text-[#1d2a4d]/80'
                      }`}
                    >
                      {lang.name}
                    </span>
                  )}
                </button>
              );
            })}
            <button
              type="button"
              data-testid="more-languages-btn"
              aria-expanded={moreLanguagesOpen}
              onClick={() => setMoreLanguagesOpen((prev) => !prev)}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                moreLanguagesOpen
                  ? 'border-[#1d2a4d] bg-[#1d2a4d]/10 text-[#1d2a4d]'
                  : 'border-[#1d2a4d]/20 bg-white text-[#1d2a4d] hover:border-[#1d2a4d]/50'
              }`}
            >
              <span dir={rtl ? 'rtl' : undefined}>{ui.moreLanguages}</span>
              {moreLanguagesOpen ? (
                <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Full 13-language picker (opened by mobile Language chip or desktop More languages) */}
        {moreLanguagesOpen && (
          <div
            data-testid="all-languages-grid"
            className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-[#1d2a4d]/15 bg-[#f6f1e7]/75 p-2.5 sm:grid-cols-3"
          >
            {LANGUAGE_OPTIONS.map((lang) => {
              const active = primaryLangCode === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  data-testid={`lang-grid-${lang.code}`}
                  onClick={() => {
                    onToggleLanguage(lang.code);
                    setMoreLanguagesOpen(false);
                  }}
                  aria-pressed={active}
                  className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm font-semibold transition-colors ${
                    active
                      ? 'border-[#1d2a4d] bg-[#1d2a4d] text-white'
                      : 'border-[#1d2a4d]/15 bg-white text-[#1d2a4d] hover:border-[#1d2a4d]/45'
                  }`}
                >
                  <span dir={lang.rtl ? 'rtl' : undefined} className="truncate">
                    {lang.nativeName}
                  </span>
                  {lang.nativeName !== lang.name && (
                    <span
                      className={`shrink-0 text-xs ${
                        active ? 'text-white/85' : 'text-[#1d2a4d]/75'
                      }`}
                    >
                      {lang.name}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {languageSwitchToast && (
          <button
            type="button"
            role="status"
            aria-live="polite"
            data-testid="language-switch-toast"
            dir={rtl ? 'rtl' : undefined}
            onClick={() => setMoreLanguagesOpen(true)}
            className="mt-2.5 inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#1d2a4d]/25 bg-[#f6f1e7] px-3 py-1.5 text-sm font-semibold text-[#1d2a4d] transition-colors hover:border-[#1d2a4d] hover:bg-[#ede5d5]"
          >
            <span>{languageSwitchToast}</span>
          </button>
        )}
      </div>

      {/* Chat Thread (shown after mic+language on mobile; hidden when empty on mobile because greeting is above mic) */}
      <div
        ref={threadRef}
        className={`order-3 min-h-[160px] max-h-[260px] flex-1 flex-col gap-3.5 overflow-y-auto p-4 sm:min-h-[240px] sm:max-h-[420px] sm:p-5 md:order-2 ${
          visibleMessages.length === 0 ? 'hidden md:flex' : 'flex border-t border-[#1d2a4d]/10 md:border-t-0'
        }`}
      >
        {visibleMessages.length === 0 ? (
          <div
            dir={rtl ? 'rtl' : undefined}
            className="my-auto rounded-2xl border-2 border-dashed border-[#1d2a4d]/15 bg-[#f6f1e7]/60 p-5 text-center sm:p-6"
          >
            <p
              data-testid="empty-chat-greeting"
              className="text-lg font-bold text-[#1d2a4d]"
            >
              {ui.emptyGreeting}
            </p>
            <p className="mt-1.5 text-base text-[#1d2a4d]/90">
              {ui.emptyHint}
            </p>
            {!saralMode && (
              <p className="mt-3 text-sm font-medium text-[#1d2a4d]/85">
                {ui.emptyDemoHintPrefix}{' '}
                <strong className="text-[#b3261e]">▶ {ui.demo}</strong>{' '}
                {ui.emptyDemoHintSuffix}
              </p>
            )}
          </div>
        ) : (
          visibleMessages.map((msg) => {
            if (msg.isEditNote) {
              return (
                <div
                  key={msg.id}
                  className={`max-w-full self-center break-words rounded-xl border border-[#1d2a4d]/20 bg-[#f6f1e7] px-4 py-2 text-center text-sm font-medium text-[#1d2a4d] transition-opacity ${
                    msg.isOptimistic ? 'opacity-75' : ''
                  }`}
                >
                  {msg.text}
                  {msg.isOptimistic && (
                    <span className="ml-2 text-sm text-[#1d2a4d]/80">
                      (refining…)
                    </span>
                  )}
                </div>
              );
            }

            const isUser = msg.role === 'user';
            const isFailed = msg.status === 'error';
            const isPending = Boolean(msg.isOptimistic || msg.status === 'sending');
            return (
              <div
                key={msg.id}
                className={`max-w-[90%] break-words rounded-2xl px-4 py-3 text-base leading-relaxed shadow-xs transition-opacity ${
                  isUser
                    ? isFailed
                      ? 'self-end rounded-br-sm border-2 border-[#b3261e] bg-[#1d2a4d]/90 text-white'
                      : 'self-end rounded-br-sm bg-[#1d2a4d] text-white'
                    : 'self-start rounded-bl-sm border border-[#1d2a4d]/20 bg-[#f6f1e7] text-[#1d2a4d]'
                } ${isPending ? 'opacity-80' : ''}`}
              >
                <div className="mb-1 flex items-center justify-between gap-3 text-xs font-bold uppercase tracking-wider opacity-85">
                  <span dir={rtl ? 'rtl' : undefined}>
                    {isUser ? ui.citizenLabel : ui.arziLabel}
                  </span>
                  {isPending && !isFailed && (
                    <span className="inline-flex items-center gap-1 font-medium normal-case tracking-normal">
                      {!isUser && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      )}
                      <span dir={rtl ? 'rtl' : undefined}>
                        {isUser ? ui.sending : ui.writing}
                      </span>
                    </span>
                  )}
                </div>

                {msg.demoSegments ? (
                  <p className="text-base leading-relaxed">
                    {msg.demoSegments.map((seg, idx) =>
                      seg.isFiller ? (
                        <span
                          key={idx}
                          className={`filler-strike mx-0.5 rounded bg-red-100 px-1 text-sm font-semibold ${
                            msg.fadeFillers ? 'filler-faded' : ''
                          }`}
                        >
                          {seg.text}
                        </span>
                      ) : (
                        <span key={idx}>{seg.text}</span>
                      )
                    )}
                  </p>
                ) : (
                  <>
                    <p
                      dir={isRtlText(msg.text, msg.language) ? 'rtl' : undefined}
                      className="whitespace-pre-wrap text-base leading-relaxed"
                    >
                      {msg.text}
                    </p>
                    {isPending && !isUser && !isFailed && (
                      <div
                        role="progressbar"
                        aria-label="Writing your letter"
                        data-testid="writing-letter-progress"
                        className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#1d2a4d]/15"
                      >
                        <div className="arzi-progress-bar h-full rounded-full bg-[#b3261e]" />
                      </div>
                    )}
                  </>
                )}

                {isFailed && onRetryMessage && (
                  <div className="mt-2 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => onRetryMessage(msg)}
                      disabled={isBusy}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-sm font-bold text-[#b3261e] hover:bg-red-50 disabled:opacity-50"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span dir={rtl ? 'rtl' : undefined}>{ui.retry}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Big Red Mic Button, Greeting (first on mobile <768px), Options Sheet & Typing Box */}
      <div
        data-testid="mic-workspace-block"
        className="order-1 rounded-t-2xl bg-[#f6f1e7]/55 px-4 py-5 md:order-3 md:rounded-b-2xl md:rounded-t-none md:border-t md:border-[#1d2a4d]/10"
      >
        <div className="flex flex-col items-center gap-3">
          {/* Mobile-first greeting directly above the mic before conversation starts */}
          {visibleMessages.length === 0 && (
            <div
              data-testid="mobile-empty-greeting"
              dir={rtl ? 'rtl' : undefined}
              className="mb-1 w-full rounded-xl border border-[#1d2a4d]/12 bg-[#fffdf8] px-4 py-3 text-center md:hidden"
            >
              <p className="text-lg font-bold text-[#1d2a4d]">
                {ui.emptyGreeting}
              </p>
              <p className="mt-1 text-sm font-medium text-[#1d2a4d]/85">
                {ui.emptyHint}
              </p>
            </div>
          )}

          {/* Centered Big Red Mic + compact Options button beside it */}
          <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div aria-hidden="true" />

            <div className="relative flex items-center justify-center">
              {micVisualState === 'listening' && (
                <>
                  <span
                    aria-hidden="true"
                    className={`animate-ping rounded-full bg-[#b3261e]/30 absolute ${
                      saralMode ? 'h-36 w-36' : 'h-28 w-28'
                    }`}
                  />
                  <span
                    aria-hidden="true"
                    className={`animate-pulse rounded-full border-4 border-[#b3261e]/55 absolute ${
                      saralMode ? 'h-36 w-36' : 'h-28 w-28'
                    }`}
                  />
                </>
              )}
              {micVisualState === 'speaking' && (
                <span
                  aria-hidden="true"
                  className={`animate-pulse rounded-full border-2 border-[#1d2a4d]/35 bg-[#1d2a4d]/10 absolute ${
                    saralMode ? 'h-36 w-36' : 'h-28 w-28'
                  }`}
                />
              )}
              <button
                type="button"
                data-testid="mic-button"
                data-mic-state={micVisualState}
                data-hold-to-talk={noisyRoomMode ? 'true' : 'false'}
                onClick={() => {
                  if (noisyRoomMode) return;
                  onToggleMic();
                }}
                onPointerDown={(e) => {
                  if (!noisyRoomMode || !onHoldMicStart) return;
                  if (e.button !== 0 && e.pointerType === 'mouse') return;
                  e.preventDefault();
                  try {
                    e.currentTarget.setPointerCapture?.(e.pointerId);
                  } catch {
                    // Ignore pointer capture errors on synthetic events
                  }
                  onHoldMicStart();
                }}
                onPointerUp={() => {
                  if (!noisyRoomMode || !onHoldMicEnd) return;
                  onHoldMicEnd();
                }}
                onPointerCancel={() => {
                  if (!noisyRoomMode || !onHoldMicEnd) return;
                  onHoldMicEnd();
                }}
                onKeyDown={(e) => {
                  if (!noisyRoomMode || !onHoldMicStart || e.repeat) return;
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    onHoldMicStart();
                  }
                }}
                onKeyUp={(e) => {
                  if (!noisyRoomMode || !onHoldMicEnd) return;
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    onHoldMicEnd();
                  }
                }}
                disabled={micVisualState === 'thinking' && !handsFreeEnabled}
                aria-label={
                  noisyRoomMode
                    ? micVisualState === 'listening'
                      ? 'Release to send'
                      : 'Hold to speak'
                    : micVisualState === 'listening'
                      ? 'Stop recording'
                      : micVisualState === 'thinking'
                        ? 'Thinking'
                        : micVisualState === 'speaking'
                          ? handsFreeEnabled && !handsFreePaused
                            ? 'Pause conversation'
                            : 'Start speaking'
                          : 'Start speaking'
                }
                className={`relative flex items-center justify-center rounded-full border-4 border-white text-white shadow-lg transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-75 ${
                  noisyRoomMode ? 'select-none touch-none' : ''
                } ${
                  saralMode ? 'h-32 w-32' : 'h-24 w-24'
                } ${
                  micVisualState === 'listening'
                    ? 'bg-[#b3261e] ring-4 ring-[#b3261e]/60'
                    : micVisualState === 'thinking'
                      ? 'bg-[#1d2a4d] ring-4 ring-[#1d2a4d]/30'
                      : micVisualState === 'speaking'
                        ? 'bg-[#1d2a4d] ring-4 ring-[#1d2a4d]/40'
                        : 'bg-[#b3261e] hover:bg-[#961f18]'
                }`}
              >
                {micVisualState === 'listening' ? (
                  <Square
                    className={saralMode ? 'h-10 w-10 fill-current' : 'h-8 w-8 fill-current'}
                    aria-hidden="true"
                  />
                ) : micVisualState === 'thinking' ? (
                  <Loader2
                    className={`animate-spin ${saralMode ? 'h-12 w-12' : 'h-10 w-10'}`}
                    aria-hidden="true"
                  />
                ) : micVisualState === 'speaking' ? (
                  <span
                    aria-hidden="true"
                    className="flex items-center justify-center gap-1.5"
                  >
                    <span className="arzi-wave-bar h-5 w-1.5 rounded-full bg-white" />
                    <span className="arzi-wave-bar arzi-wave-bar-delay-1 h-9 w-1.5 rounded-full bg-white" />
                    <span className="arzi-wave-bar arzi-wave-bar-delay-2 h-11 w-1.5 rounded-full bg-white" />
                    <span className="arzi-wave-bar arzi-wave-bar-delay-3 h-8 w-1.5 rounded-full bg-white" />
                    <span className="arzi-wave-bar arzi-wave-bar-delay-4 h-5 w-1.5 rounded-full bg-white" />
                  </span>
                ) : (
                  <Mic
                    className={saralMode ? 'h-14 w-14' : 'h-11 w-11'}
                    aria-hidden="true"
                  />
                )}
              </button>
            </div>

            {/* Single "Options" button next to the mic */}
            <div
              ref={optionsContainerRef}
              className="relative flex justify-end sm:justify-start sm:pl-2"
            >
              {hasAdvancedOptions && (
                <>
                  <button
                    type="button"
                    data-testid="voice-options-btn"
                    aria-expanded={optionsOpen}
                    aria-haspopup="dialog"
                    onClick={() => setOptionsOpen((prev) => !prev)}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                      optionsOpen || activeOptionsCount > 0
                        ? 'border-[#1d2a4d] bg-[#1d2a4d] text-white'
                        : 'border-[#1d2a4d]/25 bg-[#fffdf8] text-[#1d2a4d] hover:border-[#1d2a4d]'
                    }`}
                  >
                    <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Options</span>
                    {activeOptionsCount > 0 && (
                      <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#b3261e] px-1 text-xs font-bold text-white">
                        {activeOptionsCount}
                      </span>
                    )}
                  </button>

                  {optionsOpen && (
                    <div
                      role="dialog"
                      aria-label="Voice and accessibility options"
                      data-testid="voice-options-sheet"
                      className="arzi-fade-in absolute right-0 top-full z-40 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border-2 border-[#1d2a4d]/20 bg-[#fffdf8] p-3.5 text-left shadow-xl sm:left-0 sm:right-auto"
                    >
                      <div className="mb-2.5 flex items-center justify-between border-b border-[#1d2a4d]/10 pb-2">
                        <span className="font-heading text-sm font-bold text-[#1d2a4d]">
                          Options
                        </span>
                        <button
                          type="button"
                          onClick={() => setOptionsOpen(false)}
                          aria-label="Close options"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#1d2a4d] hover:bg-[#f6f1e7]"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {isHandsFreeSupported && onToggleHandsFree && (
                          <button
                            type="button"
                            role="switch"
                            aria-checked={handsFreeEnabled}
                            disabled={noisyRoomMode}
                            data-testid="hands-free-toggle"
                            onClick={onToggleHandsFree}
                            title={
                              noisyRoomMode
                                ? 'Turn off Noisy room mode to use Hands-free'
                                : 'Toggle Hands-free conversation mode'
                            }
                            className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${
                              handsFreeEnabled
                                ? 'border-[#1d2a4d] bg-[#1d2a4d] text-white'
                                : 'border-[#1d2a4d]/20 bg-[#f6f1e7]/70 text-[#1d2a4d] hover:border-[#1d2a4d]/50'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div
                                dir={rtl ? 'rtl' : undefined}
                                className="text-sm font-bold"
                              >
                                {ui.handsFree}
                              </div>
                              <div
                                className={`mt-0.5 text-sm leading-snug ${
                                  handsFreeEnabled
                                    ? 'text-white/85'
                                    : 'text-[#1d2a4d]/85'
                                }`}
                              >
                                Auto back-and-forth voice chat
                              </div>
                            </div>
                            <span
                              aria-hidden="true"
                              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                                handsFreeEnabled ? 'bg-[#b3261e]' : 'bg-[#1d2a4d]/25'
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                                  handsFreeEnabled ? 'translate-x-4' : 'translate-x-1'
                                }`}
                              />
                            </span>
                          </button>
                        )}

                        {onToggleNoisyRoom && (
                          <button
                            type="button"
                            role="switch"
                            aria-checked={noisyRoomMode}
                            data-testid="noisy-room-toggle"
                            onClick={onToggleNoisyRoom}
                            className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors ${
                              noisyRoomMode
                                ? 'border-[#1d2a4d] bg-[#1d2a4d] text-white'
                                : 'border-[#1d2a4d]/20 bg-[#f6f1e7]/70 text-[#1d2a4d] hover:border-[#1d2a4d]/50'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div
                                dir={rtl ? 'rtl' : undefined}
                                className="text-sm font-bold"
                              >
                                {ui.noisyRoom}
                              </div>
                              <div
                                className={`mt-0.5 text-sm leading-snug ${
                                  noisyRoomMode
                                    ? 'text-white/85'
                                    : 'text-[#1d2a4d]/85'
                                }`}
                              >
                                Hold the mic button while speaking
                              </div>
                            </div>
                            <span
                              aria-hidden="true"
                              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                                noisyRoomMode ? 'bg-[#b3261e]' : 'bg-[#1d2a4d]/25'
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                                  noisyRoomMode ? 'translate-x-4' : 'translate-x-1'
                                }`}
                              />
                            </span>
                          </button>
                        )}

                        {onToggleSaralMode && (
                          <button
                            type="button"
                            role="switch"
                            aria-checked={saralMode}
                            data-testid="saral-mode-toggle"
                            onClick={onToggleSaralMode}
                            className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors ${
                              saralMode
                                ? 'border-[#1d2a4d] bg-[#1d2a4d] text-white'
                                : 'border-[#1d2a4d]/20 bg-[#f6f1e7]/70 text-[#1d2a4d] hover:border-[#1d2a4d]/50'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div
                                dir={rtl ? 'rtl' : undefined}
                                className="text-sm font-bold"
                              >
                                {ui.saralMode}
                              </div>
                              <div
                                className={`mt-0.5 text-sm leading-snug ${
                                  saralMode
                                    ? 'text-white/85'
                                    : 'text-[#1d2a4d]/85'
                                }`}
                              >
                                Larger mic, slower voice, simpler view
                              </div>
                            </div>
                            <span
                              aria-hidden="true"
                              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                                saralMode ? 'bg-[#b3261e]' : 'bg-[#1d2a4d]/25'
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                                  saralMode ? 'translate-x-4' : 'translate-x-1'
                                }`}
                              />
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="text-center">
            <p
              data-testid="mic-state-label"
              dir={primaryLangOption?.rtl ? 'rtl' : undefined}
              className="text-base font-bold text-[#1d2a4d]"
            >
              {micStateLabel}
            </p>
            <p
              aria-live="polite"
              data-testid="conversation-status"
              className="mt-1 inline-flex min-h-[20px] items-center justify-center gap-1.5 text-sm font-medium text-[#1d2a4d]/85"
            >
              {isBusy && (
                <Loader2
                  className="h-4 w-4 shrink-0 animate-spin text-[#b3261e]"
                  aria-hidden="true"
                />
              )}
              <span>{statusText}</span>
            </p>
            {isBusy && (
              <div
                role="progressbar"
                aria-label={statusText || 'Writing your letter'}
                className="mx-auto mt-2 h-1.5 w-48 overflow-hidden rounded-full bg-[#1d2a4d]/15"
              >
                <div className="arzi-progress-bar h-full rounded-full bg-[#b3261e]" />
              </div>
            )}
          </div>

          {handsFreeEnabled && handsFreePaused && (
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                data-testid="hands-free-paused"
                onClick={onResumeHandsFree}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#1d2a4d]/25 bg-[#fffdf8] px-3.5 py-1.5 text-sm font-semibold text-[#b3261e] hover:border-[#b3261e]/60"
              >
                <span dir={rtl ? 'rtl' : undefined}>{ui.pausedPrompt}</span>
              </button>

              {handsFreeListening && (
                <div
                  data-testid="hands-free-listening"
                  aria-live="polite"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1d2a4d]/85"
                >
                  <span className="relative flex h-2 w-2" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#b3261e] opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#b3261e]" />
                  </span>
                  <span dir={rtl ? 'rtl' : undefined}>{ui.listeningWake}</span>
                </div>
              )}
            </div>
          )}

          {fallbackNotice && (
            <div
              role="alert"
              className="w-full rounded-xl border border-[#1d2a4d]/20 bg-[#fffdf8] px-3.5 py-3 text-center text-sm text-[#1d2a4d] shadow-xs"
            >
              <p className="font-semibold">{fallbackNotice}</p>
              {showTemplateFallback && onUseTemplateFallback && (
                <div className="mt-2.5 flex flex-col items-center gap-2">
                  <button
                    type="button"
                    data-testid="use-template-fallback-btn"
                    onClick={() => onUseTemplateFallback()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1d2a4d] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[#141e38]"
                  >
                    <FileText className="h-4 w-4" aria-hidden="true" />
                    <span>Use a ready letter template</span>
                  </button>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {TEMPLATE_FALLBACK_OPTIONS.map((opt) => (
                      <button
                        key={opt.docType}
                        type="button"
                        onClick={() => onUseTemplateFallback(opt.docType)}
                        className="min-h-[40px] rounded-lg border border-[#1d2a4d]/20 bg-[#f6f1e7] px-3 py-1.5 text-sm font-semibold text-[#1d2a4d] hover:border-[#1d2a4d]/50"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Flow-ready dictation & typing box (hidden in Saral mode) */}
          {!saralMode && (
            <form
              onSubmit={handleSubmit}
              data-testid="wispr-flow-box"
              className="mt-2 w-full"
            >
              <label
                htmlFor="flow-input"
                dir={rtl ? 'rtl' : undefined}
                className="mb-1.5 block text-left text-sm font-bold text-[#1d2a4d]"
              >
                {ui.wisprLabel}
              </label>
              <div className="flex items-end gap-2">
                <textarea
                  ref={textareaRef}
                  id="flow-input"
                  data-testid="flow-input"
                  rows={3}
                  dir={
                    isUrduLanguage(primaryLangCode) || isRtlText(typedInput)
                      ? 'rtl'
                      : undefined
                  }
                  value={typedInput}
                  onChange={(e) => setTypedInput(e.target.value)}
                  onKeyDown={handleTextareaKeyDown}
                  disabled={isBusy || isRecording}
                  placeholder={ui.wisprPlaceholder}
                  className={`min-h-[84px] min-w-0 max-h-[200px] flex-1 resize-none overflow-y-auto rounded-xl border-2 bg-white px-3.5 py-2.5 text-base leading-relaxed text-[#1d2a4d] placeholder:text-[#1d2a4d]/60 focus:border-[#1d2a4d] focus:outline-none transition-shadow ${
                    highlightTypingBox
                      ? 'border-[#b3261e] ring-4 ring-[#b3261e]/25'
                      : 'border-[#1d2a4d]/25'
                  }`}
                />
                <button
                  type="submit"
                  disabled={!typedInput.trim() || isBusy || isRecording}
                  aria-label="Send message"
                  className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl bg-[#1d2a4d] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#141e38] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p
                dir={rtl ? 'rtl' : undefined}
                className="mt-1.5 text-left text-sm font-medium text-[#1d2a4d]/85"
              >
                {ui.wisprHint}
              </p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

