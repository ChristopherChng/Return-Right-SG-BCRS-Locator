/**
 * @fileoverview Accessible Language Switcher Control for Singapore's Common Languages.
 *
 * Renders a compact, kid- and elderly-friendly language switcher supporting:
 * - English (`EN`)
 * - Chinese (`中文`)
 * - Bahasa Melayu (`BM`)
 * - Tamil (`தமிழ்`)
 *
 * Supports two display variants:
 * - `'compact'` (for the sticky top header — opens a crisp solid-white dropdown menu).
 * - `'grid'` (for the Profile screen — 4 large one-tap buttons).
 *
 * Use Cases:
 * - Mounted in `AppHeader` for instant language switching on every screen.
 * - Mounted in `ProfileView` alongside Easy-Read Big Text Mode.
 */

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig.ts';
import { useLanguage } from '../context/LanguageContext.tsx';
import type { SupportedLanguage } from '../types/bcrs.ts';

interface LanguageSwitcherProps {
  variant?: 'compact' | 'grid';
}

/**
 * Renders an accessible Singapore common-language switcher (`English`, `中文`, `Bahasa Melayu`, `தமிழ்`).
 *
 * @param props - Visual layout variant (`compact` dropdown for header or `grid` buttons for profile).
 * @returns Language selection UI control.
 */
export function LanguageSwitcher({ variant = 'compact' }: LanguageSwitcherProps) {
  const { language, setLanguage, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const currentOption =
    APP_CONFIG.i18n.languages.find((l) => l.code === language) ?? APP_CONFIG.i18n.languages[0];

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  /**
   * Applies the newly selected language and closes the compact dropdown menu.
   *
   * @param code - Target Singapore language code.
   */
  const handleSelectLanguage = (code: SupportedLanguage) => {
    setLanguage(code);
    setOpen(false);
  };

  if (variant === 'grid') {
    return (
      <div className="grid grid-cols-2 gap-2">
        {APP_CONFIG.i18n.languages.map((opt) => {
          const active = opt.code === language;
          return (
            <button
              key={opt.code}
              type="button"
              onClick={() => handleSelectLanguage(opt.code)}
              className={`flex min-h-[48px] items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2 text-left text-xs font-bold transition-all ${
                active
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                  : 'border-slate-200 bg-white text-slate-800 hover:bg-emerald-50'
              }`}
            >
              <span className="truncate">{opt.nativeLabel}</span>
              {active && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={t.nav.language}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border-2 border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-extrabold text-slate-800 transition-colors hover:bg-emerald-50 whitespace-nowrap sm:min-h-[42px] sm:rounded-2xl sm:px-3"
      >
        <Globe className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
        <span>{currentOption.shortLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t.nav.language}
          className="absolute right-0 top-full z-50 mt-2 w-48 overflow-hidden rounded-2xl border-2 border-emerald-100 bg-white p-1.5 shadow-xl"
        >
          {APP_CONFIG.i18n.languages.map((opt) => {
            const active = opt.code === language;
            return (
              <button
                key={opt.code}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => handleSelectLanguage(opt.code)}
                className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-bold transition-colors ${
                  active
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate">{opt.nativeLabel}</p>
                  {opt.nativeLabel !== opt.englishName && (
                    <p className="text-[11px] font-medium text-slate-500">{opt.englishName}</p>
                  )}
                </div>
                {active && <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
