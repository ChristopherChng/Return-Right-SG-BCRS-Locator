/**
 * @fileoverview Thumb-Zone Fixed Mobile Bottom Navigation Bar (Kid- & Elderly-Friendly).
 *
 * Provides generous, clearly labelled 5-tab mobile navigation (`Find`, `Receipt`, `Wallet`,
 * `Ranks`, `Profile`) with crisp icons, soft active emerald highlight pills, and large touch
 * targets so children and seniors can move effortlessly between screens with one tap.
 *
 * Use Cases:
 * - Mobile and tablet touch navigation (`< 1024px`).
 */

import { MapPin, ScanLine, Trophy, UserCircle2, Wallet } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.tsx';
import type { AppTab } from '../types/bcrs.ts';
import { formatSgd } from '../utils/currencyFormatter.ts';
import { logFunctionCall } from '../utils/logger.ts';

interface MobileBottomNavProps {
  activeTab: AppTab;
  walletBalanceSgd: number;
  onSelectTab: (tab: AppTab) => void;
}

/**
 * Renders the fixed thumb-zone bottom navigation bar for phones and tablets.
 *
 * @param props - Current active tab, SGD balance summary, and tab selection callback.
 * @returns Fixed bottom navigation bar hidden on large desktop viewports.
 */
export function MobileBottomNav({
  activeTab,
  walletBalanceSgd,
  onSelectTab,
}: MobileBottomNavProps) {
  const { t } = useLanguage();

  const tabs: Array<{ id: AppTab; label: string; icon: typeof MapPin }> = [
    { id: 'locator', label: t.nav.findShort, icon: MapPin },
    { id: 'scanner', label: t.nav.receiptShort, icon: ScanLine },
    { id: 'wallet', label: formatSgd(walletBalanceSgd), icon: Wallet },
    { id: 'leaderboard', label: t.nav.ranksShort, icon: Trophy },
    { id: 'profile', label: t.nav.profile, icon: UserCircle2 },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 left-0 right-0 z-40 border-t-2 border-emerald-100 bg-white/95 backdrop-blur-md lg:hidden pb-safe"
    >
      <div className="mx-auto grid h-[60px] max-w-lg grid-cols-5 items-center px-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                logFunctionCall('MobileBottomNav.selectTab', { tab: tab.id });
                onSelectTab(tab.id);
              }}
              className={`mx-0.5 flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors ${
                isActive
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" strokeWidth={isActive ? 2.5 : 2} aria-hidden="true" />
              <span className="max-w-full truncate text-[10px] font-extrabold tracking-tight sm:text-[11px]">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
