import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  Printer,
  Share2,
  Copy,
  Check,
  Mic,
  Square,
  Pencil,
  Eye,
  Loader2,
  ChevronDown,
  Info,
  Play,
  Pause,
  FileText,
  AlertCircle,
} from 'lucide-react';
import {
  LANGUAGE_OPTIONS,
  LANGUAGE_OPTIONS_BY_CODE,
  LanguageCode,
  LetterSelection,
  LetterSource,
  isRtlText,
  isUrduLanguage,
} from '../types';
import { CSC_CONFIRMATION_NOTE } from '../data/officeRouting';
import { EffortSnapshot, TYPICAL_WAY_COMPARISON } from '../utils/effortTracker';
import { ChunkedReaderState } from '../utils/speech';
import { getReaderUiLabels, splitLetterIntoParagraphs } from '../utils/speechPrep';
import { getUiStrings } from '../utils/uiStrings';

interface LetterCardProps {
  letter: string;
  summarySpoken: string;
  plainSummaryText?: string;
  replyLanguage: string;
  selectedLanguage: LanguageCode;
  activeLetterLanguage: LanguageCode;
  stateOfficialLanguage: LanguageCode;
  isOfflineEnglishFallback?: boolean;
  isTranslatingLetter?: boolean;
  needsCscVerificationNote?: boolean;
  letterSource?: LetterSource;
  isReady?: boolean;
  isVoiceEditing: boolean;
  isRefiningEdit?: boolean;
  isBusy: boolean;
  externalSelection?: { selection: LetterSelection; seq: number } | null;
  effortSnapshot?: EffortSnapshot | null;
  saralMode?: boolean;
  readerState?: ChunkedReaderState | null;
  audioUnavailableNotice?: string | null;
  onChangeLetter: (next: string) => void;
  onSelectLetterLanguage: (lang: LanguageCode) => void;
  onReadAloud: () => void;
  onReadSummary?: () => void;
  onPauseReading?: () => void;
  onResumeReading?: () => void;
  onStopReading?: () => void;
  onToggleVoiceEdit: (selection: LetterSelection | null) => void;
  onRecordSubmitted?: (channel: 'pdf' | 'whatsapp') => void;
}

function renderLetterWithPlaceholders(
  text: string,
  baseOffset: number,
  onClickPlaceholder: (start: number, end: number, token: string) => void
) {
  const parts: React.ReactNode[] = [];
  const regex = /(\[[^\]\n]+\])/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const start = baseOffset + match.index;
    const end = start + token.length;
    parts.push(
      <button
        key={`${start}-${token}`}
        type="button"
        onClick={() => onClickPlaceholder(start, end, token)}
        title="Tap to select this placeholder and fill it by voice"
        className="mx-0.5 inline break-words rounded bg-amber-100 px-1.5 py-0.5 text-left font-semibold text-[#b3261e] underline decoration-dashed decoration-[#b3261e]/60 underline-offset-2 hover:bg-amber-200 focus:outline-none focus:ring-2 focus:ring-[#b3261e]"
      >
        {token}
      </button>
    );
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

export function LetterCard({
  letter,
  summarySpoken,
  plainSummaryText,
  selectedLanguage,
  activeLetterLanguage,
  stateOfficialLanguage,
  isOfflineEnglishFallback = false,
  isTranslatingLetter = false,
  needsCscVerificationNote = false,
  letterSource,
  isReady = false,
  isVoiceEditing,
  isRefiningEdit = false,
  isBusy,
  externalSelection,
  effortSnapshot,
  saralMode = false,
  readerState = null,
  audioUnavailableNotice = null,
  onChangeLetter,
  onSelectLetterLanguage,
  onReadAloud,
  onReadSummary,
  onPauseReading,
  onResumeReading,
  onStopReading,
  onToggleVoiceEdit,
  onRecordSubmitted,
}: LetterCardProps) {
  const [editMode, setEditMode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [otherLangOpen, setOtherLangOpen] = useState(false);
  const [selection, setSelection] = useState<LetterSelection | null>(null);
  const [selectionHint, setSelectionHint] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);
  const paragraphRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const otherLangMenuRef = useRef<HTMLDivElement | null>(null);
  const prevReadyRef = useRef(false);

  const ui = getUiStrings(selectedLanguage);
  const readerUi = getReaderUiLabels(selectedLanguage);
  const uiRtl = isUrduLanguage(selectedLanguage);
  const hasLetter = letter.trim().length > 0;
  const paragraphs = useMemo(() => splitLetterIntoParagraphs(letter), [letter]);
  const resolvedPlainSummary = (plainSummaryText || summarySpoken || '').trim();
  const isReaderActive =
    Boolean(readerState) &&
    readerState!.status !== 'idle' &&
    (readerState!.mode === 'letter' || readerState!.mode === 'summary');
  const activeParagraphIndex =
    isReaderActive && readerState?.mode === 'letter'
      ? readerState.paragraphIndex
      : null;
  const letterIsEnglish = activeLetterLanguage === 'en';
  const showStateLangButton = stateOfficialLanguage !== 'en';
  const stateLangOption = showStateLangButton
    ? LANGUAGE_OPTIONS_BY_CODE.get(stateOfficialLanguage)
    : undefined;
  const stateLangNativeLabel =
    stateLangOption?.nativeName || stateLangOption?.name || '';
  const letterIsStateLang =
    showStateLangButton && activeLetterLanguage === stateOfficialLanguage;
  const isCustomOtherLanguage = !letterIsEnglish && !letterIsStateLang;
  const activeLangOption = LANGUAGE_OPTIONS_BY_CODE.get(activeLetterLanguage);
  const letterIsRtl =
    activeLetterLanguage === 'ur' || isRtlText(letter);

  useEffect(() => {
    if (!otherLangOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        otherLangMenuRef.current &&
        !otherLangMenuRef.current.contains(e.target as Node)
      ) {
        setOtherLangOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOtherLangOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [otherLangOpen]);

  const makeSelectionFromRange = useCallback(
    (start: number, end: number): LetterSelection | null => {
      if (start < 0 || end <= start || end > letter.length) return null;
      const selectedText = letter.slice(start, end);
      if (!selectedText.trim()) return null;
      return {
        start,
        end,
        selectedText,
        beforeText: letter.slice(Math.max(0, start - 600), start),
        afterText: letter.slice(end, Math.min(letter.length, end + 600)),
      };
    },
    [letter]
  );

  const syncPaperSelection = useCallback(() => {
    if (!hasLetter || editMode) return;
    const sel = window.getSelection();
    const container = paperRef.current;
    if (!sel || sel.isCollapsed || sel.rangeCount === 0 || !container) return;

    const rawSelected = sel.toString();
    if (!rawSelected.trim()) return;

    const range = sel.getRangeAt(0);
    if (!container.contains(range.commonAncestorContainer)) return;

    const preRange = document.createRange();
    preRange.selectNodeContents(container);
    preRange.setEnd(range.startContainer, range.startOffset);
    const startOffset = preRange.toString().length;
    const endOffset = startOffset + rawSelected.length;

    const exactSlice = letter.slice(startOffset, endOffset);
    if (exactSlice === rawSelected) {
      setSelection(makeSelectionFromRange(startOffset, endOffset));
      setSelectionHint(null);
      return;
    }

    const fallbackIdx = letter.indexOf(rawSelected.trim());
    if (fallbackIdx !== -1) {
      const trimmed = rawSelected.trim();
      setSelection(makeSelectionFromRange(fallbackIdx, fallbackIdx + trimmed.length));
      setSelectionHint(null);
    }
  }, [editMode, hasLetter, letter, makeSelectionFromRange]);

  useEffect(() => {
    document.addEventListener('selectionchange', syncPaperSelection);
    return () => {
      document.removeEventListener('selectionchange', syncPaperSelection);
    };
  }, [syncPaperSelection]);

  useEffect(() => {
    if (!hasLetter) {
      setSelection(null);
      setSelectionHint(null);
      setEditMode(false);
      prevReadyRef.current = false;
    }
  }, [hasLetter]);

  // Automatically make the letter editable once it becomes READY TO SIGN
  useEffect(() => {
    if (isReady && hasLetter && !prevReadyRef.current) {
      setEditMode(true);
    }
    prevReadyRef.current = Boolean(isReady && hasLetter);
  }, [isReady, hasLetter]);

  // Sync voice-command "change [field]" selection into LetterCard highlight
  useEffect(() => {
    if (externalSelection?.selection) {
      setSelection(externalSelection.selection);
      setSelectionHint(null);
    }
  }, [externalSelection]);

  // Switch to paper view and scroll to the active paragraph while reading the full letter aloud
  useEffect(() => {
    if (activeParagraphIndex === null) return;
    setEditMode(false);
    const paraEl = paragraphRefs.current.get(activeParagraphIndex);
    if (paraEl && typeof paraEl.scrollIntoView === 'function') {
      paraEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeParagraphIndex]);

  const handleTextareaSelect = () => {
    const el = textareaRef.current;
    if (!el) return;
    const nextSel = makeSelectionFromRange(el.selectionStart, el.selectionEnd);
    setSelection(nextSel);
    if (nextSel) setSelectionHint(null);
  };

  const handlePlaceholderClick = (start: number, end: number) => {
    const nextSel = makeSelectionFromRange(start, end);
    setSelection(nextSel);
    setSelectionHint(null);
  };

  const handleVoiceEditClick = () => {
    if (!hasLetter) return;
    if (isVoiceEditing) {
      onToggleVoiceEdit(selection);
      return;
    }
    // Check live window selection one more time in case user selected just before clicking
    if (!selection) {
      syncPaperSelection();
      const sel = window.getSelection();
      const raw = sel?.toString().trim();
      if (raw && letter.includes(raw)) {
        const idx = letter.indexOf(raw);
        const liveSel = makeSelectionFromRange(idx, idx + raw.length);
        if (liveSel) {
          setSelection(liveSel);
          setSelectionHint(null);
          onToggleVoiceEdit(liveSel);
          return;
        }
      }
      setSelectionHint(
        'First highlight any words in the letter (or tap any [bracketed] item) that you want to fix.'
      );
      return;
    }
    setSelectionHint(null);
    onToggleVoiceEdit(selection);
  };

  const handleCopy = async () => {
    if (!hasLetter) return;
    try {
      await navigator.clipboard.writeText(letter);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = letter;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadPdf = async () => {
    if (!hasLetter || isDownloadingPdf) return;
    onRecordSubmitted?.('pdf');
    setIsDownloadingPdf(true);
    try {
      const res = await fetch('/api/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          letter,
          language: activeLetterLanguage,
          title: 'Arzi Formal Application',
        }),
      });

      if (!res.ok) {
        throw new Error(`PDF request failed (${res.status})`);
      }

      const pdfBlob = await res.blob();
      const blobUrl = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `arzi-petition-${activeLetterLanguage}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    } catch {
      window.print();
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(letter)}`;

  return (
    <section
      aria-label="Formal application letter"
      className={`print-only-container min-w-0 rounded-2xl border-2 bg-[#fffdf8] p-4 shadow-md sm:p-6 ${
        hasLetter
          ? 'border-[#1d2a4d]/20'
          : 'border-dashed border-[#1d2a4d]/20'
      }`}
    >
      {/* Top Toolbar */}
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#1d2a4d]/10 pb-3.5">
        <div className="min-w-0 flex-1" dir={uiRtl ? 'rtl' : undefined}>
          <div className="flex flex-wrap items-center gap-2">
            <h3
              data-testid="formal-application-title"
              className="font-heading text-lg font-bold text-[#1d2a4d]"
            >
              {ui.formalApplicationTitle}
            </h3>
            {hasLetter && isOfflineEnglishFallback ? (
              <span
                data-testid="offline-english-note"
                className="inline-flex items-center rounded-md border border-amber-700/25 bg-amber-50 px-2 py-0.5 text-[0.6875rem] font-semibold text-amber-900"
              >
                {ui.offlineEnglishNote}
              </span>
            ) : (
              hasLetter &&
              letterSource === 'template' && (
                <span
                  data-testid="offline-template-badge"
                  className="inline-flex items-center rounded-md border border-[#1d2a4d]/20 bg-[#f6f1e7] px-2 py-0.5 text-[0.6875rem] font-semibold text-[#1d2a4d]/80"
                >
                  {ui.offlineTemplateBadge}
                </span>
              )
            )}
          </div>
          {hasLetter && (
            <p className="mt-0.5 text-sm font-medium text-[#1d2a4d]/85">
              {editMode
                ? saralMode
                  ? ui.subtitleEditSaral
                  : ui.subtitleEdit
                : ui.subtitleView}
            </p>
          )}
        </div>

        {hasLetter && (
          <button
            type="button"
            onClick={() => {
              setEditMode((prev) => !prev);
              setSelection(null);
            }}
            className="arzi-fade-in inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#1d2a4d]/25 bg-[#f6f1e7] px-3.5 py-2 text-sm font-semibold text-[#1d2a4d] hover:bg-[#ede5d5] whitespace-nowrap shrink-0"
          >
            {editMode ? (
              <>
                <Eye className="h-4 w-4" aria-hidden="true" />
                <span dir={uiRtl ? 'rtl' : undefined}>{ui.paperView}</span>
              </>
            ) : (
              <>
                <Pencil className="h-4 w-4" aria-hidden="true" />
                <span dir={uiRtl ? 'rtl' : undefined}>{ui.editText}</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Letter Language Toggle — shown with gentle fade once a draft exists */}
      {hasLetter && (
        <div
          data-testid="letter-language-toggle"
          className="arzi-fade-in no-print mb-3 flex flex-wrap items-center justify-between gap-2 text-sm"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span
              dir={uiRtl ? 'rtl' : undefined}
              className="text-sm font-bold text-[#1d2a4d]/85"
            >
              {ui.letterLanguageLabel}
            </span>
            <div className="inline-flex rounded-lg border border-[#1d2a4d]/20 bg-[#f6f1e7] p-0.5">
              <button
                type="button"
                data-testid="letter-lang-en-btn"
                disabled={isTranslatingLetter}
                aria-pressed={letterIsEnglish}
                onClick={() => {
                  setOtherLangOpen(false);
                  onSelectLetterLanguage('en');
                }}
                className={`min-h-[38px] rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${
                  letterIsEnglish
                    ? 'bg-[#1d2a4d] text-white'
                    : 'text-[#1d2a4d] hover:bg-white/70'
                }`}
              >
                English
              </button>
              {showStateLangButton && (
                <button
                  type="button"
                  data-testid="letter-lang-state-btn"
                  disabled={isTranslatingLetter}
                  aria-pressed={letterIsStateLang}
                  title={
                    stateLangOption
                      ? `${stateLangOption.name} (${stateLangNativeLabel})`
                      : undefined
                  }
                  onClick={() => {
                    setOtherLangOpen(false);
                    onSelectLetterLanguage(stateOfficialLanguage);
                  }}
                  className={`min-h-[38px] rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${
                    letterIsStateLang
                      ? 'bg-[#1d2a4d] text-white'
                      : 'text-[#1d2a4d] hover:bg-white/70'
                  }`}
                >
                  <span dir={stateLangOption?.rtl ? 'rtl' : undefined}>
                    {stateLangNativeLabel}
                  </span>
                </button>
              )}
            </div>

            <div ref={otherLangMenuRef} className="relative">
              <button
                type="button"
                data-testid="letter-other-languages-btn"
                disabled={isTranslatingLetter}
                aria-expanded={otherLangOpen}
                aria-haspopup="listbox"
                onClick={() => setOtherLangOpen((prev) => !prev)}
                className={`inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors ${
                  isCustomOtherLanguage
                    ? 'border-[#1d2a4d] bg-[#1d2a4d] text-white'
                    : 'border-[#1d2a4d]/20 bg-white text-[#1d2a4d] hover:bg-[#f6f1e7]'
                }`}
              >
                <span dir={uiRtl && !isCustomOtherLanguage ? 'rtl' : undefined}>
                  {isCustomOtherLanguage && activeLangOption
                    ? `${activeLangOption.nativeName}`
                    : ui.otherLanguages}
                </span>
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </button>

              {otherLangOpen && (
                <div
                  role="listbox"
                  aria-label="Choose letter language"
                  data-testid="letter-other-languages-menu"
                  className="absolute left-0 z-30 mt-1.5 w-60 max-h-72 overflow-y-auto rounded-xl border border-[#1d2a4d]/20 bg-[#fffdf8] p-1.5 shadow-xl"
                >
                  {LANGUAGE_OPTIONS.map((lang) => {
                    const isSelected = activeLetterLanguage === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        data-testid={`letter-lang-option-${lang.code}`}
                        onClick={() => {
                          setOtherLangOpen(false);
                          onSelectLetterLanguage(lang.code);
                        }}
                        className={`flex min-h-[40px] w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm font-semibold transition-colors ${
                          isSelected
                            ? 'bg-[#1d2a4d] text-white'
                            : 'text-[#1d2a4d] hover:bg-[#f6f1e7]'
                        }`}
                      >
                        <span dir={lang.rtl ? 'rtl' : undefined}>
                          {lang.nativeName}
                        </span>
                        <span
                          className={`text-xs ${
                            isSelected ? 'text-white/85' : 'text-[#1d2a4d]/75'
                          }`}
                        >
                          {lang.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          {isTranslatingLetter && (
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1d2a4d]/85">
              <Loader2
                className="h-4 w-4 animate-spin text-[#b3261e]"
                aria-hidden="true"
              />
              <span dir={uiRtl ? 'rtl' : undefined}>{ui.updatingLetterLang}</span>
            </span>
          )}
        </div>
      )}

      {/* Voice-Edit Control Strip — shown with gentle fade once a draft exists */}
      {hasLetter && (
        <div className="arzi-fade-in no-print mb-4 rounded-xl border border-[#1d2a4d]/15 bg-[#f6f1e7] p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              dir={uiRtl ? 'rtl' : undefined}
              className="min-w-0 flex-1 break-words text-sm text-[#1d2a4d]"
            >
              {selection ? (
                <span>
                  {ui.selectedLabel}{' '}
                  <strong className="rounded bg-amber-100 px-1.5 py-0.5 text-[#b3261e]">
                    {selection.selectedText.length > 55
                      ? `${selection.selectedText.slice(0, 55)}…`
                      : selection.selectedText}
                  </strong>
                </span>
              ) : (
                <span className="font-medium text-[#1d2a4d]/85">
                  {ui.highlightHint}
                </span>
              )}
            </div>

            <button
              type="button"
              data-testid="voice-edit-button"
              onClick={handleVoiceEditClick}
              disabled={isBusy}
              className={`inline-flex min-h-[48px] max-w-full items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                isVoiceEditing
                  ? 'bg-[#1d2a4d] ring-2 ring-[#b3261e]'
                  : 'bg-[#b3261e] hover:bg-[#961f18]'
              }`}
            >
              {isVoiceEditing ? (
                <>
                  <Square
                    className="h-4 w-4 shrink-0 fill-current"
                    aria-hidden="true"
                  />
                  <span dir={uiRtl ? 'rtl' : undefined}>{ui.tapToApplyFix}</span>
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span dir={uiRtl ? 'rtl' : undefined}>
                    {ui.fixSelectedByVoice}
                  </span>
                </>
              )}
            </button>
          </div>

          {isRefiningEdit && (
            <p
              aria-live="polite"
              dir={uiRtl ? 'rtl' : undefined}
              className="mt-2 text-sm font-semibold text-[#1d2a4d]/85"
            >
              {ui.refiningEdit}
            </p>
          )}

          {selectionHint && (
            <p className="mt-2 text-sm font-semibold text-[#b3261e]">
              {selectionHint}
            </p>
          )}
        </div>
      )}

      {/* Compact Natural-Voice Audio Player */}
      {isReaderActive && readerState && (
        <div
          role="region"
          aria-label="Letter audio player"
          data-testid="letter-audio-player"
          className="no-print mb-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#1d2a4d]/20 bg-[#f6f1e7] px-3.5 py-2.5 shadow-sm"
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="reader-play-pause-btn"
              onClick={() => {
                if (readerState.status === 'paused') {
                  onResumeReading?.();
                } else {
                  onPauseReading?.();
                }
              }}
              disabled={readerState.status === 'loading'}
              aria-label={
                readerState.status === 'paused' ? readerUi.play : readerUi.pause
              }
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#1d2a4d] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#141e38] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {readerState.status === 'loading' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : readerState.status === 'paused' ? (
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              ) : (
                <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              )}
              <span dir={uiRtl ? 'rtl' : undefined}>
                {readerState.status === 'paused' ? readerUi.play : readerUi.pause}
              </span>
            </button>

            <button
              type="button"
              data-testid="reader-stop-btn"
              onClick={() => onStopReading?.()}
              aria-label={readerUi.stop}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#1d2a4d]/25 bg-white px-3 py-1.5 text-xs font-bold text-[#1d2a4d] transition-colors hover:bg-amber-50"
            >
              <Square className="h-3 w-3 fill-current text-[#b3261e]" aria-hidden="true" />
              <span dir={uiRtl ? 'rtl' : undefined}>{readerUi.stop}</span>
            </button>
          </div>

          <div
            aria-live="polite"
            data-testid="reader-status-label"
            dir={uiRtl ? 'rtl' : undefined}
            className="flex min-w-0 items-center gap-2 text-xs font-semibold text-[#1d2a4d]"
          >
            {readerState.status === 'loading' ? (
              <span>{readerUi.preparingVoice}</span>
            ) : readerState.mode === 'letter' && readerState.paragraphIndex !== null ? (
              <span>
                {readerUi.readingParagraph(
                  readerState.paragraphIndex + 1,
                  Math.max(1, readerState.totalParagraphs)
                )}
              </span>
            ) : (
              <span>{readerUi.readingSummary}</span>
            )}
          </div>
        </div>
      )}

      {/* Audio unavailable fallback notice + plain summary */}
      {audioUnavailableNotice && (
        <div
          role="alert"
          data-testid="audio-unavailable-notice"
          className="no-print mb-3 rounded-xl border border-amber-700/35 bg-amber-50 px-3.5 py-3 text-xs text-amber-950"
        >
          <div className="flex items-start gap-2 font-semibold">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-800"
              aria-hidden="true"
            />
            <span>{audioUnavailableNotice}</span>
          </div>
          {resolvedPlainSummary && (
            <div
              data-testid="plain-summary-box"
              dir={uiRtl ? 'rtl' : undefined}
              className="mt-2 rounded-lg border border-amber-800/15 bg-white/90 px-3 py-2 text-sm leading-relaxed text-[#1d2a4d]"
            >
              <p className="mb-1 text-[0.6875rem] font-bold uppercase tracking-wider text-[#1d2a4d]/65">
                {readerUi.plainSummaryTitle}
              </p>
              <p>{resolvedPlainSummary}</p>
            </div>
          )}
        </div>
      )}

      {/* Plain summary callout while reading summary aloud */}
      {!audioUnavailableNotice &&
        isReaderActive &&
        readerState?.mode === 'summary' &&
        resolvedPlainSummary && (
          <div
            data-testid="plain-summary-box"
            dir={uiRtl ? 'rtl' : undefined}
            className="no-print mb-3 rounded-xl border border-[#1d2a4d]/20 bg-amber-50/70 px-3.5 py-3 text-sm leading-relaxed text-[#1d2a4d]"
          >
            <p className="mb-1 text-[0.6875rem] font-bold uppercase tracking-wider text-[#1d2a4d]/65">
              {readerUi.plainSummaryTitle}
            </p>
            <p>{resolvedPlainSummary}</p>
          </div>
        )}

      {/* Letter Paper Body */}
      {isBusy && hasLetter && (
        <div
          role="status"
          aria-live="polite"
          data-testid="letter-writing-progress"
          className="no-print mb-3 rounded-xl border border-[#1d2a4d]/20 bg-[#f6f1e7] px-4 py-3"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-[#1d2a4d]">
            <Loader2
              className="h-4 w-4 shrink-0 animate-spin text-[#b3261e]"
              aria-hidden="true"
            />
            <span dir={uiRtl ? 'rtl' : undefined}>{ui.writingYourLetter}</span>
          </div>
          <div
            role="progressbar"
            aria-label={ui.writingYourLetter}
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#1d2a4d]/15"
          >
            <div className="arzi-progress-bar h-full rounded-full bg-[#b3261e]" />
          </div>
        </div>
      )}

      {!hasLetter ? (
        isBusy ? (
          <div
            role="status"
            aria-live="polite"
            data-testid="letter-writing-progress"
            className="no-print rounded-xl border border-[#1d2a4d]/20 bg-white/85 p-6 text-center"
          >
            <div className="inline-flex items-center justify-center gap-2 font-heading text-base font-bold text-[#1d2a4d]">
              <Loader2
                className="h-5 w-5 shrink-0 animate-spin text-[#b3261e]"
                aria-hidden="true"
              />
              <span dir={uiRtl ? 'rtl' : undefined}>{ui.writingYourLetter}</span>
            </div>
            <div
              role="progressbar"
              aria-label={ui.writingYourLetter}
              className="mx-auto mt-3 h-2 w-full max-w-xs overflow-hidden rounded-full bg-[#1d2a4d]/15"
            >
              <div className="arzi-progress-bar h-full rounded-full bg-[#b3261e]" />
            </div>
            <p
              dir={uiRtl ? 'rtl' : undefined}
              className="mt-2.5 text-sm font-medium text-[#1d2a4d]/85"
            >
              {ui.draftingSubtext}
            </p>
          </div>
        ) : (
          <div
            data-testid="letter-empty-state"
            dir={uiRtl ? 'rtl' : undefined}
            className="no-print rounded-xl border border-dashed border-[#1d2a4d]/20 bg-white/75 p-6 text-center"
          >
            <p className="font-heading text-base font-bold text-[#1d2a4d]">
              {ui.emptyLetterTitle}
            </p>
          </div>
        )
      ) : editMode ? (
        <textarea
          ref={textareaRef}
          data-testid="letter-editor"
          dir={letterIsRtl ? 'rtl' : undefined}
          value={letter}
          onChange={(e) => onChangeLetter(e.target.value)}
          onSelect={handleTextareaSelect}
          onKeyUp={handleTextareaSelect}
          onMouseUp={handleTextareaSelect}
          rows={18}
          aria-label="Editable application letter"
          className="arzi-fade-in no-print font-letter w-full rounded-xl border border-[#1d2a4d]/25 bg-white p-4 text-base leading-relaxed text-[#1d2a4d] focus:border-[#1d2a4d] focus:outline-none sm:p-5"
        />
      ) : (
        <div
          ref={paperRef}
          data-testid="letter-paper"
          dir={letterIsRtl ? 'rtl' : undefined}
          onMouseUp={syncPaperSelection}
          onTouchEnd={syncPaperSelection}
          className="arzi-fade-in print-letter-body font-letter space-y-4 break-words whitespace-pre-wrap rounded-xl border border-[#1d2a4d]/15 bg-white p-4 text-base leading-relaxed text-[#1d2a4d] shadow-inner sm:p-7"
        >
          {paragraphs.map((para) => {
            const isHighlighted = activeParagraphIndex === para.index;
            return (
              <div
                key={para.index}
                ref={(el) => {
                  if (el) {
                    paragraphRefs.current.set(para.index, el);
                  } else {
                    paragraphRefs.current.delete(para.index);
                  }
                }}
                data-testid={`letter-paragraph-${para.index}`}
                data-active-paragraph={isHighlighted ? 'true' : undefined}
                aria-current={isHighlighted ? 'true' : undefined}
                className={`rounded-lg transition-colors duration-200 ${
                  isHighlighted
                    ? 'bg-amber-100/80 px-2.5 py-1.5 -mx-2.5 ring-2 ring-[#b3261e]/40'
                    : ''
                }`}
              >
                {renderLetterWithPlaceholders(
                  para.text,
                  para.start,
                  handlePlaceholderClick
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Print-only mirror when in edit mode so PDF always prints cleanly */}
      {hasLetter && editMode && (
        <div
          dir={letterIsRtl ? 'rtl' : undefined}
          className="hidden print:block print-letter-body font-letter whitespace-pre-wrap"
        >
          {letter}
        </div>
      )}

      {/* Visible CSC confirmation note under letter for generic (non-state-specific) routing */}
      {hasLetter && needsCscVerificationNote && (
        <div
          data-testid="csc-verify-note"
          className="arzi-fade-in no-print mt-3 flex items-start gap-2 rounded-xl border border-amber-700/30 bg-amber-50/90 px-3.5 py-2.5 text-sm font-semibold text-amber-950"
        >
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-800"
            aria-hidden="true"
          />
          <span>{CSC_CONFIRMATION_NOTE}</span>
        </div>
      )}

      {/* Effort Saved Receipt Card */}
      {isReady && hasLetter && effortSnapshot && (
        <div
          data-testid="effort-receipt-card"
          className="arzi-fade-in no-print mt-4 rounded-xl border border-[#166534]/25 bg-emerald-50/50 px-3.5 py-2.5"
        >
          <p className="text-sm font-bold text-[#1d2a4d]">
            {effortSnapshot.headline}
          </p>
          <p className="mt-0.5 text-sm font-medium text-[#1d2a4d]/85">
            {TYPICAL_WAY_COMPARISON}
          </p>
        </div>
      )}

      {/* Action Buttons — revealed with gentle fade once a draft exists */}
      {hasLetter && (
        <div
          data-testid="letter-action-buttons"
          className="arzi-fade-in no-print mt-5 flex flex-wrap items-center gap-2.5 border-t border-[#1d2a4d]/10 pt-4"
        >
          {onReadSummary && (
            <button
              type="button"
              data-testid="read-summary-btn"
              onClick={onReadSummary}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#b3261e] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#961f18] whitespace-nowrap shrink-0"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span dir={uiRtl ? 'rtl' : undefined}>{readerUi.readSummary}</span>
            </button>
          )}

          <button
            type="button"
            data-testid="read-letter-btn"
            onClick={onReadAloud}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#1d2a4d] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#141e38] whitespace-nowrap shrink-0"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            <span dir={uiRtl ? 'rtl' : undefined}>{readerUi.readFullLetter}</span>
          </button>

          <button
            type="button"
            data-testid="pdf-letter-btn"
            onClick={() => {
              void handleDownloadPdf();
            }}
            disabled={isDownloadingPdf}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-[#1d2a4d]/25 bg-white px-4 py-2.5 text-sm font-semibold text-[#1d2a4d] transition-colors hover:border-[#1d2a4d] hover:bg-[#f6f1e7] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            {isDownloadingPdf ? (
              <>
                <Loader2
                  className="h-4 w-4 animate-spin text-[#b3261e]"
                  aria-hidden="true"
                />
                <span dir={uiRtl ? 'rtl' : undefined}>{ui.preparingPdf}</span>
              </>
            ) : (
              <>
                <Printer className="h-4 w-4" aria-hidden="true" />
                <span dir={uiRtl ? 'rtl' : undefined}>{ui.downloadPdf}</span>
              </>
            )}
          </button>

          <a
            data-testid="whatsapp-letter-btn"
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onRecordSubmitted?.('whatsapp')}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-emerald-700 bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span dir={uiRtl ? 'rtl' : undefined}>{ui.shareWhatsApp}</span>
          </a>

          <button
            type="button"
            data-testid="copy-letter-btn"
            onClick={handleCopy}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-[#1d2a4d]/25 bg-white px-4 py-2.5 text-sm font-semibold text-[#1d2a4d] transition-colors hover:border-[#1d2a4d] hover:bg-[#f6f1e7] whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <span dir={uiRtl ? 'rtl' : undefined}>{ui.copied}</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span dir={uiRtl ? 'rtl' : undefined}>{ui.copyText}</span>
              </>
            )}
          </button>
        </div>
      )}
    </section>
  );
}
