/**
 * @fileoverview Customizable User Profile, Avatar Studio & Google Cloud Save View.
 *
 * Designed specifically to be joyful, warm, and effortless for both children and the elderly:
 * 1. **Google Account Login & Cloud Sync**: Oversized one-tap "Sign in with Google" button so
 *    progress (Eco Coins, wallet balance, daily tasks, custom avatar, and Singapore rankings)
 *    persists safely across devices.
 * 2. **Avatar Studio & Display Name Editor**: Pick from 6 charming Singapore mascots (Merlion Cub,
 *    Bishan Otter, Eco Hornbill, Eco Kid, Steady Uncle, Cheerful Auntie), 6 cheerful colours, 6
 *    fun accessories, a custom display name, and a Singapore neighbourhood.
 * 3. **Senior & Child Comfort Settings**: Large one-tap toggle for **Big Text & Easy-Read Mode**
 *    plus an encouraging snapshot of the user's recycling impact and active Rank Tier benefits.
 *
 * Use Cases:
 * - Rendered when the user selects the "Profile" tab in the desktop header or mobile bottom bar.
 */

import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Award,
  Check,
  Cloud,
  CloudOff,
  Coins,
  Eye,
  Footprints,
  Globe,
  LogOut,
  MapPin,
  Recycle,
  Save,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig.ts';
import { useLanguage } from '../context/LanguageContext.tsx';
import type {
  AvatarAccessoryId,
  AvatarBgId,
  AvatarMascotId,
  QuestState,
  UserProfile,
  WalletState,
} from '../types/bcrs.ts';
import { formatSgd } from '../utils/currencyFormatter.ts';
import { resolveRecyclerRank } from '../utils/gamificationEngine.ts';
import { logFunctionCall } from '../utils/logger.ts';
import { EcoAvatar } from './EcoAvatar.tsx';
import { LanguageSwitcher } from './LanguageSwitcher.tsx';

interface ProfileViewProps {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  syncStatus: 'local' | 'syncing' | 'saved' | 'error';
  lastSyncedAt: string | null;
  profile: UserProfile;
  wallet: WalletState;
  questState: QuestState;
  onSignInWithGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveProfile: (patch: Partial<UserProfile>) => Promise<boolean>;
  onToggleEasyReadMode: () => void;
  onOpenLeaderboard: () => void;
}

const NAME_IDEAS = ['Sunny Merlion', 'Eco Hero Kid', 'Steady Uncle', 'Auntie Green', 'Otter Walker'];

/**
 * Renders the friendly Google Account, Avatar Studio, Name Customizer, and Easy-Read Comfort screen.
 *
 * @param props - Auth state, user profile, wallet/quest progress, and customization callbacks.
 * @returns Warm, accessible profile & avatar studio workspace.
 */
export function ProfileView({
  user,
  authReady,
  signingIn,
  syncStatus,
  lastSyncedAt,
  profile,
  wallet,
  questState,
  onSignInWithGoogle,
  onSignOut,
  onSaveProfile,
  onToggleEasyReadMode,
  onOpenLeaderboard,
}: ProfileViewProps) {
  const { t } = useLanguage();
  const [draftName, setDraftName] = useState(profile.displayName);
  const [draftAvatarId, setDraftAvatarId] = useState<AvatarMascotId>(profile.avatarId);
  const [draftAvatarBg, setDraftAvatarBg] = useState<AvatarBgId>(profile.avatarBg);
  const [draftAccessory, setDraftAccessory] = useState<AvatarAccessoryId>(profile.avatarAccessory);
  const [draftNeighbourhood, setDraftNeighbourhood] = useState(profile.neighbourhood);
  const [draftRegion, setDraftRegion] = useState(profile.region);
  const [draftIsPublic, setDraftIsPublic] = useState(profile.isPublic);
  const [saving, setSaving] = useState(false);
  const [saveBanner, setSaveBanner] = useState<string | null>(null);

  // Sync draft form whenever cloud hydration updates profile
  useEffect(() => {
    setDraftName(profile.displayName);
    setDraftAvatarId(profile.avatarId);
    setDraftAvatarBg(profile.avatarBg);
    setDraftAccessory(profile.avatarAccessory);
    setDraftNeighbourhood(profile.neighbourhood);
    setDraftRegion(profile.region);
    setDraftIsPublic(profile.isPublic);
  }, [profile]);

  const rankProgress = resolveRecyclerRank(questState.lifetimeEcoCoins);
  const trimmedName = draftName.trim();
  const isNameValid =
    trimmedName.length >= APP_CONFIG.profile.displayNameMinLength &&
    trimmedName.length <= APP_CONFIG.profile.displayNameMaxLength;

  /**
   * Saves all customized avatar, name, neighbourhood, and leaderboard visibility edits.
   */
  const handleSave = async () => {
    if (!isNameValid) return;
    logFunctionCall('ProfileView.handleSave', {
      displayName: trimmedName,
      avatarId: draftAvatarId,
      avatarBg: draftAvatarBg,
      avatarAccessory: draftAccessory,
      neighbourhood: draftNeighbourhood,
    });
    setSaving(true);
    setSaveBanner(null);
    try {
      const ok = await onSaveProfile({
        displayName: trimmedName,
        avatarId: draftAvatarId,
        avatarBg: draftAvatarBg,
        avatarAccessory: draftAccessory,
        neighbourhood: draftNeighbourhood,
        region: draftRegion,
        isPublic: draftIsPublic,
      });
      setSaveBanner(
        ok
          ? user
            ? 'Profile saved to your Google account and updated on Singapore Rankings!'
            : 'Profile updated on this device! Sign in with Google above to save it in the cloud.'
          : 'Saved on this device, but cloud sync had a hiccup. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner: Google Sign-In & Cloud Progress Card */}
      <section className="rounded-3xl border-2 border-emerald-200/80 bg-gradient-to-br from-emerald-50 via-white to-amber-50/70 p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <EcoAvatar
              avatarId={draftAvatarId}
              avatarBg={draftAvatarBg}
              avatarAccessory={draftAccessory}
              size="xl"
              className="ring-4 ring-white"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{rankProgress.currentRank.name}</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {draftNeighbourhood} · {draftRegion}
                  </span>
                </span>
              </div>
              <h1 className="mt-1.5 truncate font-display text-xl font-bold text-slate-900 sm:text-3xl">
                {trimmedName || profile.displayName}
              </h1>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600 sm:text-sm">
                {user ? (
                  <>
                    <Cloud className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                    <span className="truncate">
                      <strong className="text-slate-900">{user.email}</strong>
                      {syncStatus === 'saved' && lastSyncedAt ? ` · ${t.profile.saved}` : ''}
                      {syncStatus === 'syncing' ? ` · ${t.profile.saving}` : ''}
                    </span>
                  </>
                ) : (
                  <>
                    <CloudOff className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                    <span>{t.profile.signInSync}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!authReady ? (
              <div className="h-12 w-44 animate-pulse rounded-2xl bg-slate-200" />
            ) : !user ? (
              <button
                type="button"
                onClick={() => void onSignInWithGoogle()}
                disabled={signingIn}
                className="inline-flex min-h-[54px] items-center justify-center gap-3 rounded-2xl border-2 border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-900 shadow-sm transition-all hover:border-emerald-400 hover:bg-emerald-50/40 disabled:opacity-60 whitespace-nowrap"
              >
                {/* Crisp Official Google 'G' Mark */}
                <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                <span>{signingIn ? t.nav.signingIn : t.nav.googleSignIn}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onOpenLeaderboard}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-emerald-700 whitespace-nowrap"
                >
                  <Trophy className="h-4 w-4" aria-hidden="true" />
                  <span>{t.profile.seeRankings}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>{t.profile.signOut}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Friendly 4-Stat Progress Strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-amber-200/80 bg-white p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
              <Coins className="h-4 w-4 text-amber-500" aria-hidden="true" />
              <span>{t.profile.ecoCoins}</span>
            </div>
            <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-slate-900">
              {questState.ecoCoins.toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-200/80 bg-white p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
              <Recycle className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span>{t.profile.bottlesCans}</span>
            </div>
            <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-slate-900">
              {wallet.totalContainersRecycled.toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl border border-sky-200/80 bg-white p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-800">
              <Footprints className="h-4 w-4 text-sky-600" aria-hidden="true" />
              <span>{t.profile.healthySteps}</span>
            </div>
            <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-slate-900">
              {questState.totalStepsWalked.toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl border border-teal-200/80 bg-white p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-800">
              <Sparkles className="h-4 w-4 text-teal-600" aria-hidden="true" />
              <span>{t.profile.walletCredits}</span>
            </div>
            <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-slate-900">
              {formatSgd(wallet.balanceSgd)}
            </p>
          </div>
        </div>
      </section>

      {/* Main 2-Column Studio: Avatar & Name Customizer + Comfort Settings */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left (8 cols): Playful Avatar Studio & Display Name */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:rounded-3xl sm:p-6 lg:col-span-8">
          <h2 className="font-display text-lg font-bold text-slate-900 sm:text-xl">
            {t.profile.avatarAndName}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{t.profile.avatarSubtitle}</p>

          {/* Step 1: Display Name */}
          <div className="mt-5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="profile-display-name"
                className="text-sm font-bold text-slate-900"
              >
                {t.profile.yourName}
              </label>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {trimmedName.length} / {APP_CONFIG.profile.displayNameMaxLength}
              </span>
            </div>
            <input
              id="profile-display-name"
              type="text"
              maxLength={APP_CONFIG.profile.displayNameMaxLength}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="e.g., Auntie Mei, Eco Kid Kai..."
              className="mt-2 min-h-[52px] w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 text-base font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
            {!isNameValid && (
              <p className="mt-1.5 text-xs font-semibold text-red-600">
                Please enter at least {APP_CONFIG.profile.displayNameMinLength} characters for your
                name.
              </p>
            )}
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500">Fun ideas:</span>
              {NAME_IDEAS.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => setDraftName(idea)}
                  className="min-h-[36px] rounded-xl bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-emerald-100 hover:text-emerald-900"
                >
                  {idea}
                </button>
              ))}
            </div>
          </div>

          {/* Step 2: Character Mascot Grid */}
          <div className="mt-6">
            <p className="text-sm font-bold text-slate-900">2. Choose Your Character</p>
            <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {APP_CONFIG.profile.avatarMascots.map((mascot) => {
                const selected = draftAvatarId === mascot.id;
                return (
                  <button
                    key={mascot.id}
                    type="button"
                    onClick={() => setDraftAvatarId(mascot.id)}
                    className={`flex min-h-[118px] flex-col items-center justify-center rounded-2xl border-2 p-3 text-center transition-all ${
                      selected
                        ? 'border-emerald-600 bg-emerald-50/70 shadow-sm ring-2 ring-emerald-500/20'
                        : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50'
                    }`}
                  >
                    <EcoAvatar
                      avatarId={mascot.id}
                      avatarBg={draftAvatarBg}
                      avatarAccessory={draftAccessory}
                      size="md"
                    />
                    <span className="mt-2 text-sm font-bold text-slate-900">{mascot.name}</span>
                    <span className="text-xs text-slate-500">{mascot.subtitle}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Background Colour & Fun Accessory */}
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <p className="text-sm font-bold text-slate-900">3. Background Colour</p>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {APP_CONFIG.profile.avatarBackgrounds.map((bg) => {
                  const selected = draftAvatarBg === bg.id;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => setDraftAvatarBg(bg.id)}
                      className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 px-2.5 py-2 text-xs font-bold transition-all ${
                        selected
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-white shadow-2xs"
                        style={{ backgroundColor: bg.ringHex }}
                      />
                      <span className="truncate">{bg.name.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-sm font-bold text-slate-900">4. Hat or Accessory</p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {APP_CONFIG.profile.avatarAccessories.map((acc) => {
                  const selected = draftAccessory === acc.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setDraftAccessory(acc.id)}
                      className={`min-h-[48px] rounded-2xl border-2 px-3 py-2 text-xs font-bold transition-all ${
                        selected
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      {acc.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Step 5: Singapore Neighbourhood */}
          <div className="mt-6">
            <p className="text-sm font-bold text-slate-900">
              5. Your Singapore Neighbourhood (for Local Rankings)
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {APP_CONFIG.profile.singaporeNeighbourhoods.map((town) => {
                const selected = draftNeighbourhood === town.name;
                return (
                  <button
                    key={town.name}
                    type="button"
                    onClick={() => {
                      setDraftNeighbourhood(town.name);
                      setDraftRegion(town.region);
                    }}
                    className={`min-h-[44px] rounded-xl border-2 px-3.5 py-2 text-xs font-bold transition-colors ${
                      selected
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-emerald-50'
                    }`}
                  >
                    {town.name} ({town.region})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Public Leaderboard Opt-In + Save CTA */}
          <div className="mt-6 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={draftIsPublic}
                onChange={(e) => setDraftIsPublic(e.target.checked)}
                className="h-5 w-5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span>{t.profile.showOnRankings}</span>
            </label>

            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving || !isNameValid}
              className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap sm:w-auto sm:text-base"
            >
              {saving ? (
                <span>{t.profile.saving}</span>
              ) : (
                <>
                  <Save className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                  <span>{t.profile.saveProfile}</span>
                </>
              )}
            </button>
          </div>

          {saveBanner && (
            <div className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
              <Check className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{saveBanner}</span>
            </div>
          )}
        </section>

        {/* Right (4 cols): Language Switcher, Easy-Read Mode & Active Perks */}
        <aside className="space-y-5 lg:col-span-4">
          {/* Singapore Common Languages Card */}
          <div className="rounded-3xl border-2 border-emerald-200 bg-emerald-50/50 p-5 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-600/15 text-emerald-800">
                <Globe className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 sm:text-lg">
                  {t.profile.languageTitle}
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">{t.profile.languageHint}</p>
              </div>
            </div>
            <div className="mt-3.5">
              <LanguageSwitcher variant="grid" />
            </div>
          </div>

          {/* Big Text / Easy-Read Mode Card */}
          <div className="rounded-3xl border-2 border-amber-200 bg-amber-50/70 p-5 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400/30 text-amber-900">
                <Eye className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 sm:text-lg">
                  {t.profile.bigTextTitle}
                </h3>
                <p className="mt-0.5 text-xs text-slate-700 sm:text-sm">
                  {t.profile.bigTextHint}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleEasyReadMode}
              className={`mt-4 flex min-h-[54px] w-full items-center justify-between rounded-2xl border-2 px-4 py-3 text-sm font-bold transition-all ${
                profile.easyReadMode
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                  : 'border-amber-300 bg-white text-slate-900 hover:bg-amber-100/50'
              }`}
            >
              <span>{profile.easyReadMode ? t.profile.bigTextOnBtn : t.profile.bigTextOffBtn}</span>
              <span
                className={`rounded-full px-3 py-1 font-mono text-xs font-extrabold ${
                  profile.easyReadMode ? 'bg-white text-emerald-800' : 'bg-amber-100 text-amber-900'
                }`}
              >
                {profile.easyReadMode ? 'A+ ON' : 'A+ OFF'}
              </span>
            </button>
          </div>

          {/* Active Rank Tier Benefits Summary */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="font-display text-lg font-bold text-slate-900">
              {t.profile.activePerks}
            </h3>
            <p className="mt-0.5 text-xs font-semibold text-emerald-700">
              Tier {rankProgress.currentRank.tierLevel} · {rankProgress.currentRank.name}
            </p>
            <ul className="mt-3.5 space-y-2.5 text-sm text-slate-700">
              <li className="rounded-2xl bg-emerald-50 px-3.5 py-2.5 font-semibold text-emerald-950">
                ⚡ {rankProgress.currentRank.coinBoosterLabel}
              </li>
              <li className="rounded-2xl bg-rose-50 px-3.5 py-2.5 font-semibold text-rose-950">
                🎂 {rankProgress.currentRank.birthdayReward}
              </li>
              <li className="rounded-2xl bg-amber-50 px-3.5 py-2.5 font-semibold text-amber-950">
                ☕ {rankProgress.currentRank.fnbDiscount}
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
