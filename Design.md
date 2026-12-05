# ReturnRight SG — Application Design Document

## 1. Purpose & Problem Statement

ReturnRight SG is a mobile-first civic web application built on Singapore's **Beverage Container Return Scheme (BCRS / Return Right)** tracking architecture (inspired by `TheDJVG/BCRSTracking`). It solves four everyday adoption barriers for residents, seniors, and international tourists:

1. **Finding the Nearest Working RVM**: Pinpoints the closest Singapore BCRS Reverse Vending Machines on an interactive Google Map with full street addresses, postal codes, walking distance, ETA, and turn-by-turn walking directions.
2. **Preventing Wasted Trips to Full Bins**: Converts real-time plastic (PET) and metal (can) bin fill percentages into plain-language estimates of **how many bottles and cans each machine can still take right now**.
3. **Removing the EZ-Link / DBS PayLah! Barrier**: Provides an instant **Virtual Deposit Wallet** in Singapore Dollars (`SGD`) with a scannable **Kopitiam / Hawker SGQR Payment Code** so bottle deposits can be spent immediately at neighbourhood coffeeshops.
4. **Eliminating 30-Day Email Receipt Claims**: Uses server-side **Gemini Vision AI (`gemini-4-hydrogen`)** to photograph and verify printed BCRS paper receipts, check S$0.10-per-container deposit math, prevent duplicate claims, and release funds into the virtual wallet automatically with zero human intervention.

---

## 2. Feature Breakdown

### Feature 1 — Nearest BCRS Machine Locator & Walking Directions
- **Unified Map Card & Location Controls (`src/components/BcrsLocatorView.tsx`, `src/components/BcrsThirdPersonWorld.tsx`, `src/components/BcrsMapCanvas.tsx`)**: Merges the Singapore BCRS Map header bar (title, open machine count, remaining slots, live GPS toggle, and Refresh control) directly into the top of the map card itself, seamlessly framing the 3D Walk / 2D Google Map viewport with zero overlapping floating controls on mobile screens.
- **Interactive Map (`src/components/BcrsMapCanvas.tsx`)**: Built with `@vis.gl/react-google-maps`, `<Map mapId="DEMO_MAP_ID">`, polished capacity-coded `<AdvancedMarker>` teardrop pins (showing combined remaining bottles & percentage left with floating selected-station callouts), custom floating Zoom / Recenter / Fit Nearby controls, a bottom quick-route station card, and modern `Route.computeRoutes()` walking polylines via `useMapsLibrary('routes')`.
- **Responsive Mobile & Web Layout + Nearby Directory (`src/components/MachineCapacityPanel.tsx`, `src/components/BcrsLocatorView.tsx`)**: Adapts cleanly from 375px mobile phones (fixed thumb-zone bottom bar, stacked full-width station title with inline distance/walk-coin strip, single-row capacity count + percentage header, concise copy) to full multi-column desktop layouts (`max-w-7xl`). Includes full street address, Singapore postal code, one-tap clipboard copy, turn-by-turn walking steps, external Google Maps deep-link handoff, and a **"Nearby BCRS Machines Around Me"** directory limited to the 5 closest BCRS machines by default (`APP_CONFIG.bcrs.nearbyMachinesPageSize`) with "Show More BCRS Machines" and "Show Top 5" controls.

### Feature 2 — Live Bin Capacity & Combined Bottle Estimation
- **Telemetry Service (`server/bcrsTelemetryService.ts`)**: Mirrors `TheDJVG/BCRSTracking` by polling public upstream `bts.bcrs.sg/forapi/v2/...` endpoints with short-TTL caching and automatic fallback to a curated 16-site Singapore island-wide dataset (Central, East, West, North, North-East).
- **Unified Capacity Math (`src/utils/capacityCalculator.ts`)**: Computes combined `remainingContainers`, `remainingPct` (% of total bin space left), plain-English drop-off guidance, and accessible status tiers (`Available`, `Filling Fast`, `Bin Full`, `Maintenance`), alongside a clean plastic/can breakdown footer.
- **At-Machine RVM Wallet Pairing (`src/components/RvmKioskPairPanel.tsx`)**: Enforces physical presence within `80 m` of the selected Singapore Return Right RVM, then displays the user's **ReturnRight Wallet QR Pass** for the kiosk scanner to read (removing the need for EZ-Link or DBS PayLah!). As the user inserts empty plastic bottles and metal cans into the kiosk, the **RVM's internal optical sensor** scans each bottle's Return Right deposit mark and streams live verified counts, `S$0.10` wallet credits, and boosted **Eco Coins** per container (`POST /api/bcrs/machines/:id/deposit`) while updating remaining bin capacity immediately.

### Feature 3 — Virtual Deposit Wallet & Kopitiam SGQR Payment
- **Instant SGD Persistence (`src/hooks/useWalletStore.ts`)**: Persists Singapore Dollar (`S$`) deposit balance, recycled container count, claimed receipt serial registry, and chronological ledger in `localStorage` and Cloud Firestore (when signed in with Google).
- **Kopitiam SGQR Display & Stall Payment Demo (`src/components/TouristWalletView.tsx`)**: Renders a scannable SVG QR voucher (`qrcode.react`) with a 5-minute auto-refreshing token and provides an interactive Singapore coffeeshop stall payment simulator (Kopi O, Teh Peng, Kaya Toast, Sugarcane Juice, or custom stall price) priced cleanly in Singapore Dollars (`S$`).

### Feature 4 — Automated AI Paper Receipt Claim
- **Capture & Demo Generator (`src/components/ReceiptScannerView.tsx`, `src/utils/sampleReceiptGenerator.ts`)**: Supports mobile rear-camera capture, photo upload, and an offscreen HTML5 Canvas thermal receipt generator so testers can run real PNG receipts through the AI pipeline immediately—including re-scanning to verify duplicate-receipt blocking.
- **Server-Side Gemini Vision OCR (`server/geminiReceiptService.ts`)**: Calls `@google/genai` with `gemini-4-hydrogen` and a strict JSON `responseSchema` (`Type.OBJECT`) to extract receipt serial code, machine ID, location, date, PET bottle count, metal can count, stated SGD refund, and confidence score.
- **Automated Audit Rules**: Verifies container deposit arithmetic (`containers × S$0.10`), authenticity flag, confidence threshold, single-receipt ceiling, and duplicate serial prevention before auto-crediting the wallet.

### Feature 5 — 3D Third-Person Walk-to-Recycle Overworld, Singapore 3D Landscape, Donation Tiers, Daily Tasks & HPB/NTUC Vouchers
- **3D Third-Person Explorer World, GPS-Only Walking & Singapore Landscape (`src/components/BcrsThirdPersonWorld.tsx`, `src/hooks/useGpsWalkTracker.ts`, `src/three/bcrsModels.ts`, `src/three/singaporeLandscape.ts`, `src/three/worldProjection.ts`)**: Default sunlit third-person over-the-shoulder Three.js walking world with 100% original procedural Singapore civic and architectural assets. Movement of the articulated 3D Explorer Avatar and Walk Quest progress/arrival are driven **strictly by real device GPS** (`navigator.geolocation.watchPosition` via `useGpsWalkTracker.ts` with Singapore bounds validation and jitter filtering)—all manual joystick, keyboard, tap-to-walk, and simulated step controls are excluded so users must physically walk within `80 m` of the BCRS machine to complete their Walk Quest and claim Eco Coins. Features real-bearing projected **3D Singapore BCRS Reverse Vending Machine Eco-Towers**, an immersive **3D Singapore Landscape** (Marina Bay waterfront, Marina Bay Sands & ArtScience lotus, Gardens by the Bay Supertree Grove & OCBC Skyway, rotating Singapore Flyer, Merlion Park with spouting water jet, Esplanade twin domes, elevated SMRT MRT viaduct with gliding train, colourful HDB heartland blocks, Peranakan shophouses, Singapore bus stops, PCN trails, and instanced tropical flora), interactive **Click-for-Info** overlays (tap any 3D BCRS tower, top station banner, nearby sighting pill, or **Info** button), free camera orbit/compass controls, and one-tap switching to the 2D Google Maps Routes view (`BcrsMapCanvas.tsx`).
- **Standardized Eco Coins Currency (`src/config/appConfig.ts`, `src/hooks/useQuestStore.ts`)**: Unified rewards economy using **Eco Coins** exclusively across walking quests, RVM bottle returns, paper receipt claims, daily tasks, and voucher redemptions. Tracks spendable `ecoCoins` separately from cumulative `lifetimeEcoCoins` so redeeming vouchers never demotes a user's unlocked tier.
- **Donation Tiers & Recycler Rank Perks (`src/utils/gamificationEngine.ts`, `src/components/RewardsVoucherModal.tsx`)**: Houses all six Singapore-themed Recycler Rank Titles directly inside the **Donation Tiers** tab—*Kampong Starter* (0 coins) → *Green Strider* (50 coins) → *Heartland Eco Ranger* (150 coins) → *Super Recycler* (350 coins) → *Lion City Eco Champion* (700 coins) → *Merlion Earth Guardian* (1,200 coins, God-Tier). Every tier unlocks three tangible benefits: an active **Coin Booster** multiplier (`1.0x` up to `2.0x`, automatically multiplying earned Eco Coins from walks and returns), a **Birthday Reward**, and **F&B Discounts** at participating Singapore kopitiams and eateries.
- **Encouraging Daily Tasks (`src/components/RewardsVoucherModal.tsx`, `src/components/WalkQuestHud.tsx`)**: Replaces static milestones with refreshing daily challenges (walking to 1–2 BCRS stations, hitting 1,000 Eco Walk steps, and recycling 5 or 15 containers today) that auto-reset each calendar day and pay bonus Eco Coins.
- **HPB & NTUC FairPrice Voucher Redemption (`src/components/RewardsVoucherModal.tsx`)**: Converts Eco Coins into scannable **Health Promotion Board (Healthy 365)** and **NTUC FairPrice** e-vouchers persisted with unique QR redemption codes.

### Feature 6 — Google Account Login, Cloud Progress Sync, Avatar Studio & Multi-Language Switcher
- **Firebase Auth & Cloud Firestore (`src/firebase.ts`, `src/services/cloudProgressService.ts`, `src/hooks/useAuthAndProfile.ts`)**: Uses Google Sign-In (`signInWithPopup`) and Cloud Firestore split-collection persistence (`/users/{uid}` private owner-only progress + `/users/{uid}/vouchers/{voucherId}` redeemed QR vouchers + `/leaderboard/{uid}` public non-PII ranking entry) secured by hardened Eight Pillars `firestore.rules`.
- **Customizable Avatar & Profile Studio (`src/components/EcoAvatar.tsx`, `src/components/ProfileView.tsx`)**: Lets users customize their display name, choose among 6 joyful Singapore mascots (*Merlion Cub*, *Bishan Otter*, *Eco Hornbill*, *Eco Kid*, *Steady Uncle*, *Cheerful Auntie*), pick from 6 vivid background palettes and 6 accessories, and select their home Singapore neighbourhood. Their customized avatar appears live in the top bar, 3D Walk-to-Recycle portrait, and Singapore leaderboard.
- **Singapore Common Language Switcher (`src/i18n/translations.ts`, `src/context/LanguageContext.tsx`, `src/components/LanguageSwitcher.tsx`)**: Lets users switch instantly between Singapore's four common official languages—**English (`EN`)**, **Chinese (`中文`)**, **Malay (`Bahasa Melayu`)**, and **Tamil (`தமிழ்`)**—from both the top navigation bar and the Profile screen, persisted in `localStorage` and synchronized with `<html lang>`.
- **Kid- & Elderly-Friendly Experience (`src/index.css`, `src/components/AppHeader.tsx`, `src/components/MobileBottomNav.tsx`)**: Warm rounded `Nunito` typography, soft eco-cream canvas, ≥48px touch targets, plain-language labels, and a one-tap **A+ Big Text / Easy-Read Mode** toggle across the entire app.

### Feature 7 — Singapore Local Rankings Leaderboard
- **Island-Wide & Regional Leaderboard (`src/components/LeaderboardView.tsx`)**: Combines live Firestore-synced recyclers with Singapore neighbourhood rankings across all 5 regions (`Central`, `East`, `West`, `North`, `North-East`), featuring a celebratory Top-3 Podium, "Your Rank in Singapore" spotlight banner, and sorting by **Eco Coins**, **Bottles & Cans**, or **Healthy Steps**.

---

## 3. Centralized Configuration & Observability

- **Centralized Config (`src/config/appConfig.ts`)**: Groups all tunable values in one place—Gemini model name (`gemini-4-hydrogen`), BCRS deposit rate (`S$0.10`), default bin capacities, upstream `bts.bcrs.sg` endpoints, cache TTL, Google Maps attribution/defaults, Singapore presets, supported language metadata (`APP_CONFIG.i18n`), and kopitiam demo items.
- **Structured Info Logging (`src/utils/logger.ts`)**:
  - `logFunctionCall(fnName, params)` logs function invocations and sanitized parameters at `info` level.
  - `logGenAiCall({ model, prompt, config, output, durationMs })` logs full Gemini request parameters and outputs while automatically stripping raw base64 `inlineData` payloads.

---

## 4. Backend API Routes (`server.ts`)

| Method & Route | Purpose |
| :--- | :--- |
| `GET /api/health` | Health check returning service status and app name. |
| `GET /api/bcrs/machines` | Returns normalized Singapore BCRS machines and capacity estimates (`?forceRefresh=true` bypasses cache). |
| `POST /api/bcrs/machines/:id/deposit` | Records direct bottle/can deposit at a machine and returns updated remaining bin capacity. |
| `POST /api/receipts/process` | Executes server-side Gemini Vision OCR and automated claim verification on a base64 receipt image. |
