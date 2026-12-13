import { useEffect, useRef, useState } from 'react';
import { Radio, X } from 'lucide-react';
import {
  AppSettings,
  LANGUAGE_OPTIONS,
  LetterLanguageSetting,
  SpeechEnginePreference,
} from '../types';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  activeEngineLabel?: string;
  onSave: (next: AppSettings) => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  settings,
  activeEngineLabel,
  onSave,
  onClose,
}: SettingsModalProps) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useAccessibleDialog(open, onClose, dialogRef);

  useEffect(() => {
    if (open) {
      setDraft(settings);
    }
  }, [open, settings]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#1d2a4d]/45 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border-2 border-[#1d2a4d]/20 bg-[#fffdf8] p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-center justify-between border-b border-[#1d2a4d]/10 pb-3">
          <h2 id="settings-title" className="font-heading text-xl font-bold text-[#1d2a4d]">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#1d2a4d] hover:bg-[#f6f1e7]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Speech Engine */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="speech-engine-select"
                className="block text-sm font-bold text-[#1d2a4d]"
              >
                Speech engine
              </label>
              {activeEngineLabel && (
                <span
                  data-testid="speech-engine-pill"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1d2a4d]/85"
                >
                  <Radio className="h-3.5 w-3.5 text-[#b3261e]" aria-hidden="true" />
                  <span>{activeEngineLabel}</span>
                </span>
              )}
            </div>
            <select
              id="speech-engine-select"
              value={draft.speechEngine}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  speechEngine: e.target.value as SpeechEnginePreference,
                })
              }
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#1d2a4d]/25 bg-white px-3.5 py-2 text-sm font-medium text-[#1d2a4d]"
            >
              <option value="auto">Auto (Gemini → Browser)</option>
              <option value="gemini">Gemini Audio Transcription</option>
              <option value="browser">Browser SpeechRecognition</option>
            </select>
          </div>

          {/* Letter Language */}
          <div>
            <label
              htmlFor="letter-lang-select"
              className="block text-sm font-bold text-[#1d2a4d]"
            >
              Letter language
            </label>
            <select
              id="letter-lang-select"
              value={draft.letterLanguage}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  letterLanguage: e.target.value as LetterLanguageSetting,
                })
              }
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#1d2a4d]/25 bg-white px-3.5 py-2 text-sm font-medium text-[#1d2a4d]"
            >
              <option value="auto">
                Auto (Selected language, or state language when state office is known)
              </option>
              {LANGUAGE_OPTIONS.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name === lang.nativeName
                    ? lang.name
                    : `${lang.name} (${lang.nativeName})`}
                </option>
              ))}
            </select>
          </div>

          {/* Speak Replies Toggle */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#1d2a4d]/15 bg-[#f6f1e7] px-4 py-3">
            <div>
              <div
                id="speak-replies-label"
                className="text-sm font-bold text-[#1d2a4d]"
              >
                Speak replies aloud
              </div>
              <div
                id="speak-replies-desc"
                className="mt-0.5 text-sm text-[#1d2a4d]/85"
              >
                Reads Arzi&apos;s questions aloud using natural voice
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.speakReplies}
              aria-labelledby="speak-replies-label"
              aria-describedby="speak-replies-desc"
              onClick={() =>
                setDraft({ ...draft, speakReplies: !draft.speakReplies })
              }
              className={`min-h-[40px] min-w-[68px] shrink-0 rounded-full px-3 text-sm font-bold transition-colors ${
                draft.speakReplies
                  ? 'bg-[#166534] text-white'
                  : 'bg-[#1d2a4d]/20 text-[#1d2a4d]'
              }`}
            >
              {draft.speakReplies ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Helper / Demo View Toggle */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#1d2a4d]/15 bg-[#f6f1e7] px-4 py-3">
            <div>
              <div
                id="helper-demo-view-label"
                className="text-sm font-bold text-[#1d2a4d]"
              >
                Helper / Demo view
              </div>
              <div
                id="helper-demo-view-desc"
                className="mt-0.5 text-sm text-[#1d2a4d]/85"
              >
                Shows &ldquo;Under the hood&rdquo; routing and technical details on the case file
              </div>
            </div>
            <button
              type="button"
              role="switch"
              data-testid="helper-demo-view-toggle"
              aria-checked={Boolean(draft.helperDemoView)}
              aria-labelledby="helper-demo-view-label"
              aria-describedby="helper-demo-view-desc"
              onClick={() =>
                setDraft({
                  ...draft,
                  helperDemoView: !draft.helperDemoView,
                })
              }
              className={`min-h-[40px] min-w-[68px] shrink-0 rounded-full px-3 text-sm font-bold transition-colors ${
                draft.helperDemoView
                  ? 'bg-[#166534] text-white'
                  : 'bg-[#1d2a4d]/20 text-[#1d2a4d]'
              }`}
            >
              {draft.helperDemoView ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Gemini Model */}
          <div>
            <label
              htmlFor="gemini-model-input"
              className="block text-sm font-bold text-[#1d2a4d]"
            >
              Gemini model name
            </label>
            <input
              id="gemini-model-input"
              type="text"
              value={draft.geminiModel}
              onChange={(e) =>
                setDraft({ ...draft, geminiModel: e.target.value })
              }
              placeholder="gemini-3.5-flash-lite"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#1d2a4d]/25 bg-white px-3.5 py-2 text-sm text-[#1d2a4d]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] rounded-xl border border-[#1d2a4d]/25 bg-white px-5 py-2.5 text-sm font-semibold text-[#1d2a4d] hover:bg-[#f6f1e7]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[48px] rounded-xl bg-[#1d2a4d] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#141e38]"
            >
              Save settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
