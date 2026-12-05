/**
 * @fileoverview Warm, Kid- & Senior-Friendly Top Navigation Bar for ReturnRight SG.
 *
 * Provides crystal-clear navigation across all five ReturnRight SG experiences (`Find Machine`,
 * `Receipt Claim`, `Wallet`, `SG Rankings`, `Profile`), plus:
 * - A one-tap **A+ Big Text** toggle so elderly users and young children can enlarge text across
 *   the entire application instantly.
 * - A Google Sign-In button when signed out, or the user's live customized **EcoAvatar** and name
 *   when signed in so progress sync is always obvious at a glance.
 *
 * Use Cases:
 * - Primary desktop navigation and compact sticky mobile top bar.
 */

import type { User } from 'firebase/auth';
import { Eye, LogIn, MapPin, Recycle, ScanLine, Trophy, UserCircle2, Wallet } from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig.ts';
import { useLanguage } from '../context/LanguageContext.tsx';
import type { AppTab, UserProfile } from '../types/bcrs.ts';
import { formatSgd } from '../utils/currencyFormatter.ts';
import { logFunctionCall } from '../utils/logger.ts';
import { EcoAvatar } from './EcoAvatar.tsx';
import { LanguageSwitcher } from './LanguageSwitcher.tsx';

interface AppHeaderProps {
  activeTab: AppTab;
  walletBalanceSgd: number;
  user: User | null;
  profile: UserProfile;
  signingIn: boolean;
  onSelectTab: (tab: AppTab) => void;
  onSignInWithGoogle: () => Promise<void>;
  onToggleEasyReadMode: () => void;
}

/**
 * Renders the warm, accessible top navigation header with custom Avatar, Easy-Read toggle,
 * and Google Account sign-in status.
 *
 * @param props - Active tab, wallet balance, Google user, customizable profile, and handlers.
 * @returns Sticky top navigation header.
 */
export function AppHeader({
  activeTab,
  walletBalanceSgd,
  user,
  profile,
  signingIn,
  onSelectTab,
  onSignInWithGoogle,
  onToggleEasyReadMode,
}: AppHeaderProps) {
  const { t } = useLanguage();

  /**
   * Navigates to the requested primary application tab.
   *
   * @param tab - Target view identifier.
   */
  const handleNavClick = (tab: AppTab) => {
    logFunctionCall('AppHeader.handleNavClick', { tab });
    onSelectTab(tab);
  };

  const navItems: Array<{ id: AppTab; label: string; icon: typeof MapPin }> = [
    { id: 'locator', label: t.nav.findMachine, icon: MapPin },
    { id: 'scanner', label: t.nav.receiptClaim, icon: ScanLine },
    { id: 'wallet', label: `${t.nav.wallet} (${formatSgd(walletBalanceSgd)})`, icon: Wallet },
    { id: 'leaderboard', label: t.nav.sgRankings, icon: Trophy },
    { id: 'profile', label: t.nav.profile, icon: UserCircle2 },
  ];

  return (
    <header className="sticky top-0 z-30 border-b-2 border-emerald-100 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-[56px] max-w-7xl items-center justify-between gap-2 px-3 sm:h-[66px] sm:gap-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('locator')}
          className="inline-flex min-w-0 shrink-0 items-center gap-2 whitespace-nowrap text-left"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm sm:h-9 sm:w-9 sm:rounded-2xl">
            <Recycle className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
          </span>
          <span className="font-display text-base font-extrabold tracking-tight text-slate-900 sm:text-xl">
            {APP_CONFIG.appName}
          </span>
        </button>

        {/* Zone 2: Desktop Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1.5 text-sm font-bold lg:flex"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl px-3.5 py-2 transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-emerald-50 hover:text-emerald-900'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language Switcher + Big Text Toggle + Sign In / Avatar */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <LanguageSwitcher variant="compact" />

          <button
            type="button"
            onClick={onToggleEasyReadMode}
            title={t.profile.bigTextTitle}
            aria-pressed={profile.easyReadMode}
            className={`inline-flex min-h-[40px] items-center gap-1 rounded-xl border-2 px-2 py-1.5 text-xs font-extrabold transition-colors whitespace-nowrap sm:min-h-[42px] sm:rounded-2xl sm:px-3 ${
              profile.easyReadMode
                ? 'border-amber-500 bg-amber-100 text-amber-950'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-amber-50'
            }`}
          >
            <Eye className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" />
            <span className="hidden sm:inline">
              {profile.easyReadMode ? t.nav.bigTextOn : t.nav.bigTextShort}
            </span>
            <span className="sm:hidden">A+</span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => handleNavClick('profile')}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-2xl border-2 border-emerald-200 bg-emerald-50/70 py-1 pl-1 pr-2 text-xs font-bold text-slate-900 transition-colors hover:bg-emerald-100/70 sm:min-h-[44px] sm:pl-1.5 sm:pr-3"
            >
              <EcoAvatar
                avatarId={profile.avatarId}
                avatarBg={profile.avatarBg}
                avatarAccessory={profile.avatarAccessory}
                size="xs"
              />
              <span className="hidden max-w-[110px] truncate sm:inline">{profile.displayName}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onSignInWithGoogle()}
              disabled={signingIn}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap sm:min-h-[44px] sm:rounded-2xl sm:px-3.5 sm:py-2"
            >
              <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">{signingIn ? '...' : t.nav.signIn}</span>
              <span className="hidden sm:inline">
                {signingIn ? t.nav.signingIn : t.nav.googleSignIn}
              </span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
