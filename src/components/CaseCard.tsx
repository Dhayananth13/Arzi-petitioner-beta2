import { useState } from 'react';
import { ChevronDown, ChevronUp, Table2 } from 'lucide-react';
import { CaseState, DOC_TYPE_LABELS, LanguageCode, isUrduLanguage } from '../types';
import { getValidationBreakdown } from '../utils/caseEngine';
import { getUiStrings } from '../utils/uiStrings';
import { PetitionTypesModal } from './PetitionTypesModal';

interface CaseCardProps {
  language?: LanguageCode;
  caseState: CaseState | null;
  dictionaryContext: string[];
  userTexts?: string[];
  effortLine?: string | null;
  saralMode?: boolean;
  helperDemoView?: boolean;
}

export function CaseCard({
  language = 'en',
  caseState,
  dictionaryContext,
  userTexts = [],
  effortLine,
  saralMode = false,
  helperDemoView = false,
}: CaseCardProps) {
  const [showUnderHood, setShowUnderHood] = useState(false);
  const [typesModalOpen, setTypesModalOpen] = useState(false);

  const ui = getUiStrings(language);
  const rtl = isUrduLanguage(language);

  const docLabel = caseState
    ? ui.docTypes[caseState.doc_type] ||
      DOC_TYPE_LABELS[caseState.doc_type] ||
      ui.newPetition
    : ui.newPetition;
  const isReady = Boolean(caseState?.ready);
  const validation = getValidationBreakdown(caseState, userTexts);
  const routing = validation.routing;

  const letterSourceLabel = !caseState?.letter?.trim()
    ? 'Not generated yet'
    : caseState.letterSource === 'template'
      ? 'Offline template'
      : 'AI-generated';

  return (
    <div className="no-print">
      <section
        aria-label={ui.caseFileTitle}
        className="relative overflow-hidden rounded-2xl border-2 border-[#1d2a4d]/15 bg-[#fffdf8] p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1" dir={rtl ? 'rtl' : undefined}>
            <div
              data-testid="case-file-title"
              className="text-sm font-bold uppercase tracking-wider text-[#1d2a4d]/85"
            >
              {ui.caseFileTitle}
            </div>
            <h2 className="font-heading mt-1 text-xl font-bold text-[#1d2a4d] sm:text-2xl">
              {docLabel}
            </h2>
            <p className="mt-1 break-words text-base font-semibold text-[#1d2a4d]/90">
              {ui.toLabel}{' '}
              <span className="underline decoration-[#1d2a4d]/35 underline-offset-4">
                {caseState?.authority || ui.waitingForDetails}
              </span>
            </p>
          </div>

          {/* Rotated Rubber Stamp */}
          <div
            dir={rtl ? 'rtl' : undefined}
            aria-label={isReady ? ui.stampReady : ui.stampDraft}
            className={`shrink-0 select-none rounded-lg border-[3px] px-3.5 py-1.5 font-heading text-sm font-bold uppercase tracking-widest transition-all duration-300 ${
              isReady
                ? '-rotate-3 border-[#166534] bg-emerald-50 text-[#166534] ring-2 ring-[#166534]/20'
                : '-rotate-6 border-[#b3261e] bg-red-50/70 text-[#b3261e]'
            }`}
          >
            {isReady ? ui.stampReady : ui.stampDraft}
          </div>
        </div>

        {/* Collected Fields */}
        {caseState && caseState.fields.length > 0 ? (
          <dl className="mt-4 grid grid-cols-1 gap-2.5 border-t border-[#1d2a4d]/10 pt-4 sm:grid-cols-2">
            {caseState.fields.map((field, idx) => (
              <div
                key={`${field.label}-${idx}`}
                className="min-w-0 rounded-xl bg-[#f6f1e7]/80 px-3.5 py-2.5"
              >
                <dt className="text-sm font-bold text-[#1d2a4d]/85">
                  {field.label}
                </dt>
                <dd className="mt-0.5 break-words text-base font-semibold text-[#1d2a4d]">
                  {field.value}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p
            dir={rtl ? 'rtl' : undefined}
            className="mt-4 border-t border-[#1d2a4d]/10 pt-4 text-sm font-medium text-[#1d2a4d]/85"
          >
            {ui.emptyFieldsHint}
          </p>
        )}

        {/* Missing Items */}
        {caseState && caseState.missing.length > 0 && (
          <div className="mt-4 border-t border-[#1d2a4d]/10 pt-3.5">
            <div
              dir={rtl ? 'rtl' : undefined}
              className="mb-2 text-sm font-bold uppercase tracking-wider text-[#b3261e]"
            >
              {ui.stillNeeded}
            </div>
            <div className="flex flex-wrap gap-2">
              {caseState.missing.map((item, idx) => (
                <span
                  key={`${item}-${idx}`}
                  className="inline-flex items-center rounded-lg border-2 border-dashed border-[#b3261e]/60 bg-red-50/50 px-3 py-1 text-sm font-semibold text-[#b3261e]"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Vocabulary & Spelling Context Strip */}
        <div className="mt-4 border-t border-[#1d2a4d]/10 pt-3">
          <div className="flex flex-wrap items-baseline gap-1.5 text-sm text-[#1d2a4d]/90">
            <span
              data-testid="words-arzi-knows-label"
              dir={rtl ? 'rtl' : undefined}
              className="font-bold text-[#1d2a4d]"
            >
              {ui.namesSpellRight}
            </span>
            <span className="leading-relaxed">
              {dictionaryContext.join(' · ')}
            </span>
          </div>
        </div>
      </section>

      {/* Under the hood section — shown only when Helper / Demo view is enabled in Settings */}
      {helperDemoView && !saralMode && (
        <div className="mt-2 px-1">
          <button
            type="button"
            data-testid="under-the-hood-toggle"
            aria-expanded={showUnderHood}
            onClick={() => setShowUnderHood((prev) => !prev)}
            className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-[#1d2a4d]/85 transition-colors hover:text-[#1d2a4d]"
          >
            {showUnderHood ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
            <span dir={rtl ? 'rtl' : undefined}>{ui.underTheHood}</span>
          </button>

          {showUnderHood && (
            <div
              data-testid="under-the-hood-panel"
              className="mt-1.5 rounded-xl border border-[#1d2a4d]/15 bg-[#fffdf8]/95 px-4 py-3 text-sm text-[#1d2a4d]/90"
            >
              <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <dt className="font-bold uppercase tracking-wide text-[#1d2a4d]/60">
                    Detected petition type
                  </dt>
                  <dd className="mt-0.5 font-medium text-[#1d2a4d]">
                    {caseState ? `${docLabel} (${caseState.doc_type})` : 'Not detected yet'}
                  </dd>
                </div>

                <div>
                  <dt className="font-bold uppercase tracking-wide text-[#1d2a4d]/60">
                    Letter source
                  </dt>
                  <dd className="mt-0.5 font-medium text-[#1d2a4d]">
                    {letterSourceLabel}
                  </dd>
                </div>

                <div className="sm:col-span-2">
                  <dt className="font-bold uppercase tracking-wide text-[#1d2a4d]/60">
                    Office routing
                  </dt>
                  <dd
                    data-testid="under-the-hood-routing"
                    className={`mt-0.5 font-semibold ${
                      routing?.mode === 'state_specific'
                        ? 'text-[#166534]'
                        : 'text-amber-900'
                    }`}
                  >
                    {routing ? routing.routingLabel : 'Not routed yet'}
                  </dd>
                </div>

                <div className="sm:col-span-2">
                  <dt className="font-bold uppercase tracking-wide text-[#1d2a4d]/60">
                    Department, officer &amp; why
                  </dt>
                  <dd
                    data-testid="under-the-hood-office"
                    className="mt-0.5 space-y-1 text-[#1d2a4d]"
                  >
                    <div>
                      <span className="font-semibold">
                        {routing
                          ? `${routing.officerDesignation} — ${routing.departmentName}`
                          : caseState?.authority || 'Not routed yet'}
                      </span>
                      {routing && (
                        <span className="ml-1.5 text-[#1d2a4d]/65">
                          ({routing.officeLevel} level)
                        </span>
                      )}
                    </div>
                    {routing?.throughChannel && (
                      <div className="text-[#1d2a4d]/85">
                        <span className="font-semibold">Through:</span>{' '}
                        {routing.throughChannel}
                      </div>
                    )}
                    <div className="text-[#1d2a4d]/85">
                      <span className="font-semibold">Why:</span>{' '}
                      {validation.officeReason}
                    </div>
                    {routing?.source && (
                      <div className="text-[0.6875rem] text-[#1d2a4d]/60">
                        Source: {routing.source}
                      </div>
                    )}
                  </dd>
                </div>

                <div className="sm:col-span-2">
                  <dt className="font-bold uppercase tracking-wide text-[#1d2a4d]/60">
                    Required fields ({validation.requiredFilled.length}/{validation.requiredTotal} filled)
                  </dt>
                  <dd className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-[#1d2a4d]">
                    <span>
                      <strong className="text-[#166534]">Filled:</strong>{' '}
                      {validation.requiredFilled.length > 0
                        ? validation.requiredFilled.join(', ')
                        : 'None yet'}
                    </span>
                    <span>
                      <strong className="text-[#b3261e]">Missing:</strong>{' '}
                      {validation.requiredMissing.length > 0
                        ? validation.requiredMissing.join(', ')
                        : 'None'}
                    </span>
                  </dd>
                </div>

                {effortLine && (
                  <div className="sm:col-span-2">
                    <dt className="font-bold uppercase tracking-wide text-[#1d2a4d]/60">
                      Effort saved
                    </dt>
                    <dd
                      data-testid="under-the-hood-effort"
                      className="mt-0.5 font-medium text-[#1d2a4d]"
                    >
                      {effortLine}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="mt-3 border-t border-[#1d2a4d]/10 pt-2.5">
                <button
                  type="button"
                  data-testid="view-all-petition-types-btn"
                  onClick={() => setTypesModalOpen(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-bold text-[#1d2a4d] underline decoration-[#1d2a4d]/40 underline-offset-4 transition-colors hover:text-[#b3261e]"
                >
                  <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span dir={rtl ? 'rtl' : undefined}>{ui.viewAllPetitionTypes}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <PetitionTypesModal
        open={typesModalOpen}
        onClose={() => setTypesModalOpen(false)}
      />
    </div>
  );
}
