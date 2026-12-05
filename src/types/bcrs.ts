/**
 * @fileoverview Core TypeScript Domain Models for ReturnRight SG (Singapore BCRS Tracking & Instant Wallet).
 *
 * This module defines the shared strongly-typed contracts used across both the Express backend
 * services and the React mobile-first frontend application. It models:
 *
 * 1. Singapore BCRS Reverse Vending Machine (RVM) telemetry normalized from upstream `bts.bcrs.sg`
 *    endpoints (inspired by TheDJVG/BCRSTracking) or curated Singapore fallback feeds, including
 *    dual plastic/metal bin fill percentages and estimated remaining bottle/can capacities.
 * 2. Geospatial coordinates, neighbourhood presets, and Google Maps Routes API walking directions
 *    payloads (distance, duration, and turn-by-turn steps).
 * 3. Automated AI Receipt Claim structures returned by server-side Gemini multimodal OCR, capturing
 *    receipt serial numbers, container breakdowns, deposit arithmetic verification, and auto-credit status.
 * 4. Zero-login Tourist Virtual Wallet entities including multi-currency conversion definitions,
 *    kopitiam/coffeeshop SGQR payment payloads, and chronological transaction ledger entries.
 *
 * Use Cases:
 * - Type-safe communication between Express `/api/*` endpoints and React hooks/components.
 * - Consistent capacity calculation, anti-duplicate receipt tracking, and wallet balance auditing.
 */

export type MachineStatus = 'operational' | 'filling_fast' | 'full' | 'maintenance';

export type MachineRegion = 'Central' | 'East' | 'West' | 'North' | 'North-East';

export type DataSourceMode = 'live' | 'curated';

export type SupportedCurrency = 'SGD' | 'USD' | 'MYR' | 'EUR' | 'JPY' | 'AUD' | 'GBP' | 'CNY';

export type SupportedLanguage = 'en' | 'zh' | 'ms' | 'ta';

export interface LanguageOption {
  code: SupportedLanguage;
  shortLabel: string;
  nativeLabel: string;
  englishName: string;
}

export type AppTab = 'locator' | 'scanner' | 'wallet' | 'leaderboard' | 'profile';

export type MachineFilterMode = 'all' | 'high_capacity' | 'operational';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface BcrsMachine {
  id: string;
  machineCode: string;
  name: string;
  operator: string;
  address: string;
  postalCode: string;
  region: MachineRegion;
  lat: number;
  lng: number;
  status: MachineStatus;
  plasticFillPct: number;
  metalFillPct: number;
  plasticMaxCapacity: number;
  metalMaxCapacity: number;
  estimatedBottlesRemaining: number;
  estimatedCansRemaining: number;
  totalRemainingCapacity: number;
  operatingHours: string;
  acceptedPaymentMethods: string[];
  lastUpdated: string;
  dataSource: DataSourceMode;
}

export interface BcrsMachineWithDistance extends BcrsMachine {
  distanceMeters: number;
  estimatedWalkMinutes: number;
}

export interface BcrsFeedResponse {
  machines: BcrsMachine[];
  dataSource: DataSourceMode;
  upstreamStatus: string;
  fetchedAt: string;
  totalOperational: number;
  totalEstimatedBottleSlots: number;
}

export interface WalkingStep {
  instruction: string;
  distanceText: string;
  durationText: string;
  maneuver?: string;
}

export interface WalkingRouteInfo {
  machineId: string;
  distanceMeters: number;
  durationMillis: number;
  distanceText: string;
  durationText: string;
  steps: WalkingStep[];
}

export interface ReceiptClaimExtraction {
  isBcrsReceipt: boolean;
  receiptId: string;
  machineId: string;
  machineLocation: string;
  receiptDate: string;
  plasticBottleCount: number;
  metalCanCount: number;
  extractedTotalSgd: number;
  confidence: number;
  notes: string;
}

export interface ReceiptClaimResult extends ReceiptClaimExtraction {
  verifiedContainerCount: number;
  verifiedAmountSgd: number;
  mathMatchesReceipt: boolean;
  autoApproved: boolean;
  rejectionReason: string | null;
  processedAt: string;
  modelUsed: string;
}

export type TransactionType = 'direct_deposit' | 'receipt_claim' | 'kopitiam_payment';

export interface WalletTransaction {
  id: string;
  type: TransactionType;
  title: string;
  subtitle: string;
  amountSgd: number;
  containerCount?: number;
  receiptId?: string;
  merchantName?: string;
  timestamp: string;
}

export interface WalletState {
  walletId: string;
  balanceSgd: number;
  selectedCurrency: SupportedCurrency;
  claimedReceiptIds: string[];
  totalContainersRecycled: number;
  transactions: WalletTransaction[];
}

export interface CurrencyConfig {
  code: SupportedCurrency;
  name: string;
  symbol: string;
  ratePerSgd: number;
  decimals: number;
}

export interface SgPresetLocation {
  id: string;
  label: string;
  area: string;
  lat: number;
  lng: number;
}

export interface KopitiamMenuItem {
  id: string;
  stallName: string;
  itemName: string;
  priceSgd: number;
  hawkerCentre: string;
}

export type VoucherPartner = 'HPB' | 'NTUC FairPrice';

export interface RecyclerRankTitle {
  id: string;
  name: string;
  minCoins: number;
  tagline: string;
  tierLevel: number;
  coinBoosterMultiplier: number;
  coinBoosterLabel: string;
  birthdayReward: string;
  fnbDiscount: string;
}

export type DailyTaskMetric = 'walks' | 'containers' | 'steps';

export interface DailyTaskDefinition {
  id: string;
  title: string;
  description: string;
  metric: DailyTaskMetric;
  target: number;
  rewardCoins: number;
}

export interface RewardVoucherOffer {
  id: string;
  partner: VoucherPartner;
  title: string;
  subtitle: string;
  valueSgd: number;
  costCoins: number;
  validDays: number;
}

export interface RedeemedVoucher {
  id: string;
  offerId: string;
  partner: VoucherPartner;
  title: string;
  valueSgd: number;
  voucherCode: string;
  paidWith: string;
  redeemedAt: string;
  expiresAt: string;
}

export interface ActiveWalkQuest {
  machineId: string;
  machineName: string;
  machineCode: string;
  startOrigin: LatLng;
  targetLocation: LatLng;
  totalDistanceMeters: number;
  estimatedSteps: number;
  estimatedCalories: number;
  rewardCoins: number;
  progressPct: number;
  startedAt: string;
}

export interface QuestState {
  /** Spendable Eco Coins balance for redeeming HPB & NTUC vouchers. */
  ecoCoins: number;
  /** Cumulative lifetime Eco Coins earned (determines Rank Tier — never drops when spending). */
  lifetimeEcoCoins: number;
  totalStepsWalked: number;
  totalMetersWalked: number;
  completedWalkQuests: number;
  /** Daily task tracking (resets each calendar day). */
  dailyDateKey: string;
  dailyWalksCompleted: number;
  dailyContainersRecycled: number;
  dailyStepsWalked: number;
  claimedDailyTaskIds: string[];
  redeemedVouchers: RedeemedVoucher[];
}

export type AvatarMascotId =
  | 'merlion'
  | 'otter'
  | 'hornbill'
  | 'explorer'
  | 'ahgong'
  | 'ahma';

export type AvatarBgId = 'emerald' | 'amber' | 'sky' | 'rose' | 'teal' | 'coral';

export type AvatarAccessoryId =
  | 'none'
  | 'eco_cap'
  | 'sun_hat'
  | 'star_glasses'
  | 'flower_crown'
  | 'hero_cape';

export interface UserProfile {
  displayName: string;
  avatarId: AvatarMascotId;
  avatarBg: AvatarBgId;
  avatarAccessory: AvatarAccessoryId;
  region: MachineRegion;
  neighbourhood: string;
  easyReadMode: boolean;
  isPublic: boolean;
}

export interface AvatarMascotOption {
  id: AvatarMascotId;
  name: string;
  subtitle: string;
}

export interface AvatarBgOption {
  id: AvatarBgId;
  name: string;
  ringHex: string;
  bgClass: string;
  fillHex: string;
}

export interface AvatarAccessoryOption {
  id: AvatarAccessoryId;
  name: string;
}

export interface SgNeighbourhoodOption {
  name: string;
  region: MachineRegion;
}

export interface LeaderboardPlayer {
  uid: string;
  displayName: string;
  avatarId: AvatarMascotId;
  avatarBg: AvatarBgId;
  avatarAccessory: AvatarAccessoryId;
  region: MachineRegion;
  neighbourhood: string;
  lifetimeEcoCoins: number;
  totalContainersRecycled: number;
  totalStepsWalked: number;
  rankTitle: string;
  isCurrentUser?: boolean;
  source: 'cloud' | 'community';
}

