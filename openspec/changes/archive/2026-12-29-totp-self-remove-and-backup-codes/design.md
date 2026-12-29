# Design

## Context

EdgeBalancer's auth subsystem lives in flat legacy files under `server/src/{routes,controllers,services,utils,middleware}/`, with `User` as the single Mongoose document holding `totpDevices[]`, `passkeys[]`, and `preferredSecondFactor`. Existing AES-256-GCM helpers in `server/src/utils/encryption.ts` protect TOTP secrets and Cloudflare credentials using `ENCRYPTION_KEY`, though only `opaqueCookie.ts` strictly validates `/^[0-9a-fA-F]{64}$/`.

On the client, all 2FA management lives in `client/src/app/(dashboard)/settings/page.tsx`, while sign-in 2FA challenges live in `client/src/components/auth/GoogleAuthPanel.tsx` using `OtpInput.tsx` (strictly 6-digit numeric auto-submit with no submit button).

## Goals / Non-Goals

**Goals:**
- Let users remove an enrolled TOTP device using a code from *any* confirmed TOTP device (including the device being removed), preserving lost-device removal and the 90s single-use Redis replay lock.
- Add 5 unique, single-use 8-digit numeric backup codes stored as salted `crypto.scrypt` one-way hashes (`{ hash, salt, usedAt }`) on `User`.
- Automatically wipe `backupCodes` when the user removes their last remaining 2FA factor (0 confirmed TOTP devices and 0 passkeys).
- Enforce strict `/^[0-9a-fA-F]{64}$/` validation of `ENCRYPTION_KEY` at boot and in `encryption.ts`.
- Expose backup codes in the `"Try another way"` chooser on sign-in whenever `'backup'` is in `methods` (including when the user has 1 primary method + backup codes).
- Guarantee atomic single-use redemption so concurrent requests cannot redeem the same backup code twice.
- Update `AGENTS.md`, `ARCHITECTURE.md`, and `openspec/config.yaml` to align with the user-approved backup codes feature and fix doc drift (`stage: 'pending-2fa'`, `passkeys`).

**Non-Goals:**
- No password auth, SMS OTP, or email OTP.
- No adding `bcrypt` / `bcryptjs` or other external dependencies (uses Node built-in `crypto.scrypt`).
- No using backup codes to remove TOTP devices or passkeys.
- No changes to `OtpInput.tsx` contract, `k8s/`, MCP tools, or Worker templates.

## Decisions

### 1. TOTP removal candidate set
In `server/src/controllers/totpController.ts` (`removeTotp`), replace:
```ts
const others = confirmedDevices(user).filter((other) => !other._id.equals(device._id));
const candidates = others.length > 0 ? others : [device];
```
with `const candidates = confirmedDevices(user);` and update the 400 error copy to:
- Multiple devices: `'That code is not valid. Use a code from any of your authenticator apps.'`
- Single device: `'That code is not valid. Check your authenticator app and try again.'`

*Why*: Minimal root-cause fix. Preserves lost-phone removal, replay protection (`verifyAgainst`), and single-device removal while allowing the target device's own code.

### 2. Backup code format & generation (8-digit numeric)
- Generate **5** unique codes using `crypto.randomInt(0, 100_000_000).toString().padStart(8, '0')` (uniform, zero modulo bias). Loop with a `Set<string>` to guarantee all 5 are unique.
- Format for one-time display / download as `XXXX-XXXX` (e.g. `4829-1037`).
- Normalization on verify: strip whitespace and hyphens (`raw.replace(/[\s-]/g, '')`), validate `/^\d{8}$/`.

### 3. Salted `crypto.scrypt` one-way hashing (vs `bcrypt` or AES-256-GCM)
- Use Node built-in `crypto.scrypt` (promisified) with a unique 16-byte random salt (`crypto.randomBytes(16).toString('hex')`) and 32-byte derived key length (`hash` stored as hex).
- Use `crypto.timingSafeEqual` over equal-length buffers when comparing derived hashes during verification.
- *Why `scrypt` over `AES-256-GCM`*: Backup codes are displayed once and never decrypted for viewing; one-way hashing ensures that even a combined DB + `ENCRYPTION_KEY` compromise cannot reveal unused codes.
- *Why `scrypt` over `bcrypt` / `HMAC-SHA256`*: `bcrypt`/`bcryptjs` is not installed (no new dependency rule), and an 8-digit numeric code space (10^8 ≈ 26.6 bits) benefits from a slow memory-hard KDF (`scrypt`) against offline brute force if the DB leaks.
- **Separate safeguard**: Tighten `ENCRYPTION_KEY` validation in `server/src/utils/encryption.ts` and `server/src/index.ts` to trim and match `/^[0-9a-fA-F]{64}$/` (matching `opaqueCookie.ts`) for existing AES-256-GCM secrets (`totpDevices[]` and Cloudflare credentials).

### 4. Mongoose schema, atomic persistence & auto-cleanup
Add `IBackupCode` and `BackupCodeSchema` in `server/src/models/User.ts`:
```ts
export interface IBackupCode {
  _id: Types.ObjectId;
  hash: string;
  salt: string;
  usedAt: Date | null;
}
```
- `backupCodes: { type: [BackupCodeSchema], default: [] }` on `UserSchema`.
- No new indexes required; existing user documents default to `[]`.
- **Generate/Regenerate**: `User.findByIdAndUpdate(userId, { $set: { backupCodes: hashedEntries } }, { new: true })` atomically replaces all 5 previous codes in one write.
- **Redeem (race-safe)**: Compute `scrypt` against each unused entry (`usedAt === null`, max 5 entries per user) and compare with `crypto.timingSafeEqual`. On match, mark it used atomically with a guarded update:
  ```ts
  const updated = await User.findOneAndUpdate(
    { _id: userId, backupCodes: { $elemMatch: { _id: matched._id, usedAt: null } } },
    { $set: { 'backupCodes.$.usedAt': new Date() } },
    { new: true }
  );
  if (!updated) return null; // lost race to concurrent redemption
  ```
- **Auto-clear when last 2FA factor is removed**:
  - In both `removeTotp` (`server/src/controllers/totpController.ts`) and `removePasskey` (`server/src/controllers/passkeyController.ts`), immediately after removing the target device/passkey, check `if (!hasSecondFactor(user)) { user.set('backupCodes', []); }` before `await user.save()`.
  - Because `hasSecondFactor(user)` checks only real factors (`confirmed TOTP` or `passkeys`), removing one of two factors keeps `backupCodes` intact, while removing the very last factor wipes `backupCodes` in the same database save.

### 5. Routes, rate limiting, and `eb_2fa` contract
Follow existing flat auth route conventions in `server/src/routes/authRoutes.ts`:
- `POST /api/auth/2fa/backup-codes/generate` — `STRICT` rate limit (5 req/15m in prod), `[authenticate, generateBackupCodes]`. Returns `400` if `!hasSecondFactor(user)`. Returns `{ success: true, data: { codes, user }, message }`.
- `POST /api/auth/2fa/backup-codes/verify` — `STRICT` rate limit, `[...backupCodeValidation, verifyBackupCodeLogin]`. `backupCodeValidation` normalizes whitespace/hyphens and rejects non-8-digit input with `400`. Reads & verifies `eb_2fa` cookie (`stage === 'pending-2fa'`). On match: atomically marks `usedAt`, clears `eb_2fa`, issues session cookie, returns `{ success: true, data: { user }, message }`. On wrong code, already used, race loss, or missing challenge: `401`.
- Do NOT add `'backup'` to `preferredSecondFactor` (backup codes are a fallback, never a primary preferred method).
- Keep `availableMethods(user)` / `hasSecondFactor(user)` limited to `'passkey' | 'totp'`. Add `hasUnusedBackupCodes(user)` in `server/src/utils/authSession.ts` and include `'backup'` in `POST /api/auth/google`'s `methods` array only when `hasSecondFactor(user) && hasUnusedBackupCodes(user)`.
- `USER_ME_SELECT` in `authController.ts` adds `backupCodes.usedAt` (never `hash`/`salt`) so `toUserPayload(user)` computes:
  - `backupCodesTotal: user.backupCodes?.length ?? 0`
  - `backupCodesRemaining: (user.backupCodes ?? []).filter((c) => !c.usedAt).length`

### 6. Client UI & state
- `client/src/types/api.ts`: keep `SecondFactorMethod = 'totp' | 'passkey'`; add `ChallengeMethod = SecondFactorMethod | 'backup'`, widen `TwoFactorChallenge.methods`, add `backupCodesRemaining?` and `backupCodesTotal?` on `User`.
- `client/src/lib/api.ts`: add `generateBackupCodes()` (`POST /auth/2fa/backup-codes/generate`) and `verifyBackupCode({ code })` (`POST /auth/2fa/backup-codes/verify`).
- `client/src/contexts/AuthContext.tsx`: add `verifyBackupCode(code: string)`.
- `client/src/app/(dashboard)/settings/page.tsx`:
  - Update `TotpCard` multi-device copy (`"Enter a code from any of your authenticator apps (including this one) to remove it."`).
  - Remove stale `"No static recovery codes — enroll a spare device"` copy in `TwoFactorSection`.
  - Add `BackupCodesCard` inside `TwoFactorSection`: shows remaining/total count, disabled notice if no TOTP/passkey enrolled, Generate / Regenerate (gated by existing `ConfirmModal` warning that all old codes stop working immediately), and an in-memory one-time reveal panel with Copy All and Download `.txt` buttons (never stored in `localStorage`/`sessionStorage`).
- `client/src/components/auth/GoogleAuthPanel.tsx`:
  - Add `'backup'` to `stage` union (`null | 'passkey' | 'totp' | 'backup' | 'choose'`).
  - Never auto-select `'backup'` as default; keep passkey/totp primary.
  - Because `methods` includes `'backup'` whenever unused codes exist, `methods.length > 1` is true even when the user has only 1 primary method (e.g. TOTP + backup codes), so `"Try another way"` automatically appears and opens the chooser showing the backup code option.
  - In `stage === 'backup'`, render a dedicated numeric text `<input>` (`inputMode="numeric"`, placeholder `1234-5678`, strips non-digits up to 8 digits) + submit button, leaving `OtpInput.tsx` untouched.

### 7. Documentation & invariant alignment
Update:
- `AGENTS.md`: note one-time `scrypt`-hashed backup codes (sign-in only) alongside TOTP + WebAuthn passkeys.
- `ARCHITECTURE.md`: update 2FA section and anti-pattern notes; fix `stage: 'pending-2fa'` and `passkeys` drift.
- `openspec/config.yaml`: update context/proposal rules to reflect one-time `scrypt`-hashed backup codes and fix `stage: 'pending-2fa'` and `passkeys` drift.

## Risks / Trade-offs

- **8-digit numeric entropy**: 10^8 possibilities (~26.6 bits) is lower than 40-bit alphanumeric codes. *Mitigation*: `STRICT` rate limit (5 req/15m per IP/route in prod), salted `crypto.scrypt` slow hashing against offline attacks, single-use atomic consumption, and automatic wipe when 2FA is disabled.
- **`scrypt` CPU cost per verify**: At most 5 unused entries exist per user, so verifying up to 5 hashes with default Node `scrypt` params (`N=16384, r=8, p=1`) completes in tens of milliseconds on a single request behind the `STRICT` rate limit.
- **No extra OTP step on regenerate**: User chose authenticated-only regeneration. *Mitigation*: `STRICT` rate limit, confirmation modal in UI, and authenticated session cookie required (staged `eb_2fa` tokens rejected).
- **Wiping backup codes on last factor removal**: Users who disable 2FA and later re-enable it must generate a fresh set of 5 backup codes (intended behavior to prevent stale unused codes).
