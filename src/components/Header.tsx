import { useEffect, useRef, useState } from 'react';
import {
  Play,
  RotateCcw,
  Settings,
  FolderOpen,
  Download,
  Menu,
  X,
} from 'lucide-react';
import { LanguageCode, isUrduLanguage } from '../types';
import { getUiStrings } from '../utils/uiStrings';

interface HeaderProps {
  language?: LanguageCode;
  isDemoRunning: boolean;
  applicationsCount: number;
  canInstallPwa?: boolean;
  onRunDemo: () => void;
  onNewArzi: () => void;
  onOpenApplications: () => void;
  onOpenSettings: () => void;
  onInstallPwa?: () => void;
}

export function Header({
  language = 'en',
  isDemoRunning,
  applicationsCount,
  canInstallPwa = false,
  onRunDemo,
  onNewArzi,
  onOpenApplications,
  onOpenSettings,
  onInstallPwa,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);
  const ui = getUiStrings(language);
  const rtl = isUrduLanguage(language);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        mobileMenuRef.current &&
        !mobileMenuRef.current.contains(e.target as Node)
      ) {
        setMobileMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const runMenuAction = (fn: () => void) => {
    setMobileMenuOpen(false);
    fn();
  };

  return (
    <div className="no-print">
      <header className="border-b-2 border-[#1d2a4d]/15 bg-[#fffdf8]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 md:py-3.5 sm:px-6">
          {/* Brand */}
          <div className="flex min-w-0 flex-col">
            <h1 className="font-heading text-2xl font-bold tracking-tight text-[#1d2a4d] md:text-4xl whitespace-nowrap shrink-0">
              Arzi<span className="text-[#b3261e]">.</span>
            </h1>
            <p
              data-testid="header-tagline"
              dir={rtl ? 'rtl' : undefined}
              className="mt-0.5 hidden text-sm font-medium text-[#1d2a4d]/85 md:block md:text-base"
            >
              {ui.tagline}
            </p>
          </div>

          {/* Mobile (<768px): single compact Menu button */}
          <div ref={mobileMenuRef} className="relative md:hidden">
            <button
              type="button"
              data-testid="mobile-menu-btn"
              aria-expanded={mobileMenuOpen}
              aria-haspopup="menu"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-2 border-[#1d2a4d]/25 bg-white px-4 py-2 text-sm font-bold text-[#1d2a4d] shadow-xs transition-colors hover:border-[#1d2a4d] hover:bg-[#f6f1e7] whitespace-nowrap shrink-0"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>Menu</span>
              {applicationsCount > 0 && !mobileMenuOpen && (
                <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#b3261e] px-1.5 py-0.5 text-xs font-bold tabular-nums text-white">
                  {applicationsCount}
                </span>
              )}
            </button>

            {mobileMenuOpen && (
              <div
                role="menu"
                aria-label="Arzi menu"
                data-testid="mobile-header-menu"
                className="arzi-fade-in absolute right-0 z-50 mt-2 w-64 rounded-2xl border-2 border-[#1d2a4d]/20 bg-[#fffdf8] p-2 shadow-xl"
              >
                {canInstallPwa && onInstallPwa && (
                  <button
                    type="button"
                    role="menuitem"
                    data-testid="mobile-install-pwa-btn"
                    onClick={() => runMenuAction(onInstallPwa)}
                    className="mb-1 flex min-h-[46px] w-full items-center gap-3 rounded-xl bg-[#F54D34] px-3.5 py-2.5 text-left text-sm font-bold text-white transition-colors hover:bg-[#dc3f28]"
                  >
                    <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span dir={rtl ? 'rtl' : undefined}>{ui.installArzi}</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  data-testid="mobile-demo-btn"
                  onClick={() => runMenuAction(onRunDemo)}
                  className="flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-bold text-[#b3261e] transition-colors hover:bg-red-50"
                >
                  <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
                  <span dir={rtl ? 'rtl' : undefined}>
                    {isDemoRunning ? ui.replayDemo : ui.demo}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  data-testid="mobile-my-applications-btn"
                  onClick={() => runMenuAction(onOpenApplications)}
                  className="flex min-h-[46px] w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold text-[#1d2a4d] transition-colors hover:bg-[#f6f1e7]"
                >
                  <span className="inline-flex items-center gap-3">
                    <FolderOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span dir={rtl ? 'rtl' : undefined}>{ui.myApplications}</span>
                  </span>
                  {applicationsCount > 0 && (
                    <span className="inline-flex min-w-[22px] items-center justify-center rounded-full bg-[#1d2a4d] px-1.5 py-0.5 text-xs font-bold tabular-nums text-white">
                      {applicationsCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  role="menuitem"
                  data-testid="mobile-new-petition-btn"
                  onClick={() => runMenuAction(onNewArzi)}
                  className="flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold text-[#1d2a4d] transition-colors hover:bg-[#f6f1e7]"
                >
                  <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span dir={rtl ? 'rtl' : undefined}>{ui.startNewPetition}</span>
                </button>

                <div className="my-1 border-t border-[#1d2a4d]/10" />

                <button
                  type="button"
                  role="menuitem"
                  data-testid="mobile-settings-btn"
                  onClick={() => runMenuAction(onOpenSettings)}
                  className="flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold text-[#1d2a4d] transition-colors hover:bg-[#f6f1e7]"
                >
                  <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span dir={rtl ? 'rtl' : undefined}>{ui.settings}</span>
                </button>
              </div>
            )}
          </div>

          {/* Desktop (>=768px): direct action buttons without technical Speech pill */}
          <div className="hidden flex-wrap items-center gap-2.5 md:flex">
            {canInstallPwa && onInstallPwa && (
              <button
                type="button"
                data-testid="install-pwa-btn"
                onClick={onInstallPwa}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#F54D34] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-transform active:scale-[0.98] hover:bg-[#dc3f28] whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span dir={rtl ? 'rtl' : undefined}>{ui.installArzi}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onRunDemo}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#b3261e] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-transform active:scale-[0.98] hover:bg-[#961f18] whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />
              <span dir={rtl ? 'rtl' : undefined}>
                {isDemoRunning ? ui.replayDemo : ui.demo}
              </span>
            </button>

            <button
              type="button"
              data-testid="my-applications-btn"
              onClick={onOpenApplications}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-[#1d2a4d]/25 bg-white px-4 py-2.5 text-sm font-semibold text-[#1d2a4d] transition-colors hover:border-[#1d2a4d] hover:bg-[#f6f1e7] whitespace-nowrap shrink-0"
            >
              <FolderOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span dir={rtl ? 'rtl' : undefined}>{ui.myApplications}</span>
              {applicationsCount > 0 && (
                <span className="inline-flex min-w-[22px] items-center justify-center rounded-full bg-[#1d2a4d] px-1.5 py-0.5 text-xs font-bold tabular-nums text-white">
                  {applicationsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              data-testid="start-new-petition-btn"
              onClick={onNewArzi}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-[#1d2a4d]/25 bg-white px-4 py-2.5 text-sm font-semibold text-[#1d2a4d] transition-colors hover:border-[#1d2a4d] hover:bg-[#f6f1e7] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span dir={rtl ? 'rtl' : undefined}>{ui.startNewPetition}</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-[#1d2a4d]/25 bg-white px-4 py-2.5 text-sm font-semibold text-[#1d2a4d] transition-colors hover:border-[#1d2a4d] hover:bg-[#f6f1e7] whitespace-nowrap shrink-0"
            >
              <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span dir={rtl ? 'rtl' : undefined}>{ui.settings}</span>
            </button>
          </div>
        </div>
      </header>
    </div>
  );
}
