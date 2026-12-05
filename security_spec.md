# ReturnRight SG — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **PII Isolation**: Private user documents under `/users/{userId}` (containing `email`, `walletId`, `balanceSgd`, `claimedReceiptIds`) are readable and writable **only** by the verified authenticated owner (`request.auth.uid == userId && request.auth.token.email_verified == true`). Collection listing on `/users` is completely forbidden (`allow list: if false`).
2. **Subcollection Master Gate**: Redeemed vouchers under `/users/{userId}/vouchers/{voucherId}` require the parent `/users/{userId}` document to exist (`exists(...)`), enforce `ownerId == request.auth.uid`, and are immutable after creation (no client mutation of redeemed voucher codes).
3. **Public Leaderboard Integrity**: `/leaderboard/{userId}` contains **zero PII** (no email, no balance, no receipt IDs). Signed-in users may read/list only entries where `resource.data.isPublic == true`. Users may create or update **only** their own `{userId}` leaderboard entry, and cannot impersonate another `uid` or inject extra fields.
4. **Strict Timestamps & Immutability**: `createdAt` must equal `request.time` on creation and remain immutable on update. `updatedAt` must equal `request.time` on every write. `uid` and `ownerId` are immutable after creation.
5. **Bounded Payloads & Path Hardening**: Every single-document operation validates `isValidId(...)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars), every string checks `.size()`, every numeric metric checks realistic non-negative bounds, and arrays (`claimedReceiptIds <= 50`, `claimedDailyTaskIds <= 10`) enforce strict size caps and element type checks.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Private Read**: `GET /users/userA` with `auth = null`.
2. **Cross-User PII Read**: `GET /users/userA` while authenticated as `userB`.
3. **Users Collection Scraping**: `LIST /users` while authenticated as `userA`.
4. **Unverified Email Write**: `CREATE /users/userA` with `auth.token.email_verified = false`.
5. **Identity Spoofing on Create**: `CREATE /leaderboard/userB` while authenticated as `userA` with `uid: "userB"`.
6. **Shadow Field Injection**: `UPDATE /users/userA` adding ghost field `isAdmin: true` or `role: "superadmin"`.
7. **Timestamp Forgery**: `CREATE /users/userA` with client-supplied `createdAt: Timestamp(2020-01-01)` instead of `request.time`.
8. **Immutable Field Tampering**: `UPDATE /users/userA` modifying `uid` or `createdAt`.
9. **Resource Poisoning (Oversized String)**: `UPDATE /leaderboard/userA` setting `displayName` to a 500-character string.
10. **Array Flood Attack**: `UPDATE /users/userA` setting `claimedReceiptIds` to an array of 51 items or non-string item `[12345]`.
11. **Invalid Enum / Negative Metric**: `UPDATE /leaderboard/userA` setting `avatarId: "hacked"` or `lifetimeEcoCoins: -500`.
12. **Orphaned Voucher or Voucher Tampering**: `CREATE /users/userA/vouchers/v1` when parent `/users/userA` does not exist, or `UPDATE /users/userA/vouchers/v1` trying to alter `voucherCode` / `valueSgd`.
