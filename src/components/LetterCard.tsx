import { useCallback, useEffect, useRef, useState } from 'react';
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
} from 'lucide-react';
import {
  LANGUAGE_OPTIONS,
  LANGUAGE_OPTIONS_BY_CODE,
  LanguageCode,
  LetterSelection,
  LetterSource,
  isRtlText,
} from '../types';
import { CSC_CONFIRMATION_NOTE } from '../data/officeRouting';
import { EffortSnapshot, TYPICAL_WAY_COMPARISON } from '../utils/effortTracker';

interface LetterCardProps {
  letter: string;
  summarySpoken: string;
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
  onChangeLetter: (next: string) => void;
  onSelectLetterLanguage: (lang: LanguageCode) => void;
  onReadAloud: () => void;
  onToggleVoiceEdit: (selection: LetterSelection | null) => void;
  onRecordSubmitted?: (channel: 'pdf' | 'whatsapp') => void;
}

function renderLetterWithPlaceholders(
  text: string,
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
    const start = match.index;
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
    lastIndex = end;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

export function LetterCard({
  letter,
  summarySpoken,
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
  onChangeLetter,
  onSelectLetterLanguage,
  onReadAloud,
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
  const otherLangMenuRef = useRef<HTMLDivElement | null>(null);
  const prevReadyRef = useRef(false);

  const hasLetter = letter.trim().length > 0;
  const letterIsEnglish = activeLetterLanguage === 'en';
  const effectiveStateLang: LanguageCode =
    stateOfficialLanguage === 'en' ? 'hi' : stateOfficialLanguage;
  const stateLangOption =
    LANGUAGE_OPTIONS_BY_CODE.get(effectiveStateLang) ||
    LANGUAGE_OPTIONS_BY_CODE.get('hi');
  const stateLangNativeLabel =
    stateLangOption?.nativeName || stateLangOption?.name || 'हिन्दी';
  const letterIsStateLang = activeLetterLanguage === effectiveStateLang;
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
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-heading text-lg font-bold text-[#1d2a4d]">
              Formal Application · औपचारिक अर्ज़ी
            </h3>
            {hasLetter && isOfflineEnglishFallback ? (
              <span
                data-testid="offline-english-note"
                className="inline-flex items-center rounded-md border border-amber-700/25 bg-amber-50 px-2 py-0.5 text-[0.6875rem] font-semibold text-amber-900"
              >
                Offline: letter in English
              </span>
            ) : (
              hasLetter &&
              letterSource === 'template' && (
                <span
                  data-testid="offline-template-badge"
                  className="inline-flex items-center rounded-md border border-[#1d2a4d]/20 bg-[#f6f1e7] px-2 py-0.5 text-[0.6875rem] font-semibold text-[#1d2a4d]/80"
                >
                  Built from offline template
                </span>
              )
            )}
          </div>
          <p className="text-xs font-medium text-[#1d2a4d]/70">
            {editMode
              ? saralMode
                ? 'Editable — tap words to fix by voice or edit below'
                : 'Editable — type or dictate directly with Wispr Flow, or highlight words to fix by voice'
              : 'Select any words or tap a [highlighted] item to fix it by voice'}
          </p>
        </div>

        <button
          type="button"
          disabled={!hasLetter}
          onClick={() => {
            setEditMode((prev) => !prev);
            setSelection(null);
          }}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#1d2a4d]/25 bg-[#f6f1e7] px-3.5 py-2 text-sm font-semibold text-[#1d2a4d] hover:bg-[#ede5d5] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          {editMode ? (
            <>
              <Eye className="h-4 w-4" aria-hidden="true" />
              <span>Paper view</span>
            </>
          ) : (
            <>
              <Pencil className="h-4 w-4" aria-hidden="true" />
              <span>Edit text</span>
            </>
          )}
        </button>
      </div>

      {/* Letter Language Toggle (English / State official language + Other languages) */}
      <div
        data-testid="letter-language-toggle"
        className="no-print mb-3 flex flex-wrap items-center justify-between gap-2 text-xs"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold uppercase tracking-wider text-[#1d2a4d]/70">
            Letter language:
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
              className={`min-h-[32px] rounded-md px-2.5 py-1 font-semibold transition-colors ${
                letterIsEnglish
                  ? 'bg-[#1d2a4d] text-white'
                  : 'text-[#1d2a4d] hover:bg-white/70'
              }`}
            >
              English
            </button>
            <button
              type="button"
              data-testid="letter-lang-state-btn"
              disabled={isTranslatingLetter}
              aria-pressed={letterIsStateLang}
              title={stateLangOption ? `${stateLangOption.name} (${stateLangNativeLabel})` : undefined}
              onClick={() => {
                setOtherLangOpen(false);
                onSelectLetterLanguage(effectiveStateLang);
              }}
              className={`min-h-[32px] rounded-md px-2.5 py-1 font-semibold transition-colors ${
                letterIsStateLang
                  ? 'bg-[#1d2a4d] text-white'
                  : 'text-[#1d2a4d] hover:bg-white/70'
              }`}
            >
              <span dir={stateLangOption?.rtl ? 'rtl' : undefined}>
                {stateLangNativeLabel}
              </span>
            </button>
          </div>

          <div ref={otherLangMenuRef} className="relative">
            <button
              type="button"
              data-testid="letter-other-languages-btn"
              disabled={isTranslatingLetter}
              aria-expanded={otherLangOpen}
              aria-haspopup="listbox"
              onClick={() => setOtherLangOpen((prev) => !prev)}
              className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold transition-colors ${
                isCustomOtherLanguage
                  ? 'border-[#1d2a4d] bg-[#1d2a4d] text-white'
                  : 'border-[#1d2a4d]/20 bg-white text-[#1d2a4d]/85 hover:bg-[#f6f1e7]'
              }`}
            >
              <span>
                {isCustomOtherLanguage && activeLangOption
                  ? `${activeLangOption.nativeName}`
                  : 'Other languages'}
              </span>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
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
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition-colors ${
                        isSelected
                          ? 'bg-[#1d2a4d] text-white'
                          : 'text-[#1d2a4d] hover:bg-[#f6f1e7]'
                      }`}
                    >
                      <span dir={lang.rtl ? 'rtl' : undefined}>{lang.nativeName}</span>
                      <span
                        className={
                          isSelected ? 'text-white/80' : 'text-[#1d2a4d]/60'
                        }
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
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#1d2a4d]/75">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#b3261e]" aria-hidden="true" />
            <span>Updating letter language…</span>
          </span>
        )}
      </div>

      {/* Voice-Edit Control Strip */}
      <div className="no-print mb-4 rounded-xl border border-[#1d2a4d]/15 bg-[#f6f1e7] p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 break-words text-sm text-[#1d2a4d]">
            {selection ? (
              <span>
                Selected:{' '}
                <strong className="rounded bg-amber-100 px-1.5 py-0.5 text-[#b3261e]">
                  {selection.selectedText.length > 55
                    ? `${selection.selectedText.slice(0, 55)}…`
                    : selection.selectedText}
                </strong>
              </span>
            ) : (
              <span className="text-[#1d2a4d]/75">
                Highlight text or tap a{' '}
                <span className="font-semibold text-[#b3261e]">[placeholder]</span>{' '}
                below to change it by voice.
              </span>
            )}
          </div>

          <button
            type="button"
            data-testid="voice-edit-button"
            onClick={handleVoiceEditClick}
            disabled={!hasLetter || isBusy}
            className={`inline-flex min-h-[48px] max-w-full items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
              isVoiceEditing
                ? 'bg-[#1d2a4d] ring-2 ring-[#b3261e]'
                : 'bg-[#b3261e] hover:bg-[#961f18]'
            }`}
          >
            {isVoiceEditing ? (
              <>
                <Square className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
                <span>Tap to apply spoken fix</span>
              </>
            ) : (
              <>
                <Mic className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Fix selected text by voice</span>
              </>
            )}
          </button>
        </div>

        {isRefiningEdit && (
          <p aria-live="polite" className="mt-2 text-xs font-semibold text-[#1d2a4d]/75">
            Applied your spoken fix — polishing formal phrasing…
          </p>
        )}

        {selectionHint && (
          <p className="mt-2 text-xs font-semibold text-[#b3261e]">
            {selectionHint}
          </p>
        )}
      </div>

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
            <span>Writing your letter…</span>
          </div>
          <div
            role="progressbar"
            aria-label="Writing your letter"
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
              <span>Writing your letter…</span>
            </div>
            <div
              role="progressbar"
              aria-label="Writing your letter"
              className="mx-auto mt-3 h-2 w-full max-w-xs overflow-hidden rounded-full bg-[#1d2a4d]/15"
            >
              <div className="arzi-progress-bar h-full rounded-full bg-[#b3261e]" />
            </div>
            <p className="mt-2.5 text-xs font-medium text-[#1d2a4d]/70">
              Checking your details and drafting your formal application…
            </p>
          </div>
        ) : (
          <div className="no-print rounded-xl border border-dashed border-[#1d2a4d]/20 bg-white/70 p-6 text-center">
            <p className="font-heading text-base font-bold text-[#1d2a4d]">
              Your formal letter will appear here
            </p>
            <p className="mt-1.5 text-sm text-[#1d2a4d]/70">
              Speak your problem on the left (or tap{' '}
              <strong className="text-[#b3261e]">▶ Demo</strong>). Arzi will format
              the official petition, read it back, and let you fix any part by voice.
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
          className="no-print font-letter w-full rounded-xl border border-[#1d2a4d]/25 bg-white p-4 text-base leading-relaxed text-[#1d2a4d] focus:border-[#1d2a4d] focus:outline-none sm:p-5"
        />
      ) : (
        <div
          ref={paperRef}
          data-testid="letter-paper"
          dir={letterIsRtl ? 'rtl' : undefined}
          onMouseUp={syncPaperSelection}
          onTouchEnd={syncPaperSelection}
          className="print-letter-body font-letter break-words whitespace-pre-wrap rounded-xl border border-[#1d2a4d]/15 bg-white p-4 text-base leading-relaxed text-[#1d2a4d] shadow-inner sm:p-7"
        >
          {renderLetterWithPlaceholders(letter, handlePlaceholderClick)}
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
          className="no-print mt-3 flex items-start gap-2 rounded-xl border border-amber-700/30 bg-amber-50/90 px-3.5 py-2.5 text-xs font-semibold text-amber-950"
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
          className="no-print mt-4 rounded-xl border border-[#166534]/25 bg-emerald-50/50 px-3.5 py-2.5"
        >
          <p className="text-xs font-bold text-[#1d2a4d]">
            {effortSnapshot.headline}
          </p>
          <p className="mt-0.5 text-xs text-[#1d2a4d]/65">
            {TYPICAL_WAY_COMPARISON}
          </p>
        </div>
      )}

      {/* Action Buttons */}
      <div className="no-print mt-5 flex flex-wrap items-center gap-2.5 border-t border-[#1d2a4d]/10 pt-4">
        <button
          type="button"
          data-testid="read-letter-btn"
          onClick={onReadAloud}
          disabled={!hasLetter && !summarySpoken}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#1d2a4d] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#141e38] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
        >
          <Volume2 className="h-4 w-4" aria-hidden="true" />
          <span>Read it to me</span>
        </button>

        <button
          type="button"
          data-testid="pdf-letter-btn"
          onClick={() => {
            void handleDownloadPdf();
          }}
          disabled={!hasLetter || isDownloadingPdf}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-[#1d2a4d]/25 bg-white px-4 py-2.5 text-sm font-semibold text-[#1d2a4d] transition-colors hover:border-[#1d2a4d] hover:bg-[#f6f1e7] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
        >
          {isDownloadingPdf ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-[#b3261e]" aria-hidden="true" />
              <span>Preparing PDF…</span>
            </>
          ) : (
            <>
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Download PDF</span>
            </>
          )}
        </button>

        {hasLetter ? (
          <a
            data-testid="whatsapp-letter-btn"
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onRecordSubmitted?.('whatsapp')}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-emerald-700 bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>Share on WhatsApp</span>
          </a>
        ) : (
          <button
            type="button"
            data-testid="whatsapp-letter-btn"
            disabled
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-emerald-700/40 bg-emerald-700/40 px-4 py-2.5 text-sm font-bold text-white cursor-not-allowed opacity-55 whitespace-nowrap shrink-0"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>Share on WhatsApp</span>
          </button>
        )}

        <button
          type="button"
          data-testid="copy-letter-btn"
          onClick={handleCopy}
          disabled={!hasLetter}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-[#1d2a4d]/25 bg-white px-4 py-2.5 text-sm font-semibold text-[#1d2a4d] transition-colors hover:border-[#1d2a4d] hover:bg-[#f6f1e7] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy text</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
