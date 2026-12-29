# Proposal

## Why

Two friction and recovery gaps exist in EdgeBalancer's two-factor authentication (2FA) flow:

1. When a user has multiple authenticator (TOTP) apps enrolled, `POST /api/auth/2fa/remove` rejects the target device's own 6-digit code and forces the user to enter a code from a *different* app. Users who still hold the device they are retiring expect its own OTP to work, while users who lost a device still need another enrolled app to authorize removal.
2. Users currently have no backup recovery codes if they lose access to their authenticator app or passkey. Adding a small, one-time-shown set of 5 numeric 8-digit backup codes (stored as salted `crypto.scrypt` one-way hashes) gives users a safe self-service sign-in fallback without relying on SMS or email OTP.

## What Changes

- **Allow any confirmed TOTP device to authorize TOTP removal**:
  - Update `POST /api/auth/2fa/remove` (`server/src/controllers/totpController.ts`) to verify the submitted 6-digit code against `confirmedDevices(user)` (all confirmed apps, including the target device being removed) instead of excluding the target device when `others.length > 0`.
  - Update the inline removal prompt in `client/src/app/(dashboard)/settings/page.tsx` (`TotpCard`) to reflect that any enrolled authenticator app's code (including the one being removed) is accepted when multiple apps exist.
  - Update `server/src/__tests__/integration/totp.test.ts` so the target device's own code now succeeds while invalid/replayed codes still fail.
- **Add 5 one-time-shown 8-digit backup codes (salted `scrypt` hashed)**:
  - Add a `backupCodes` subdocument array on `User` (`server/src/models/User.ts`), each storing `{ hash, salt, usedAt }` hashed with Node built-in `crypto.scrypt` using a unique random 16-byte salt per code.
  - Tighten `ENCRYPTION_KEY` validation in `server/src/utils/encryption.ts` and `server/src/index.ts` to validate `/^[0-9a-fA-F]{64}$/` (matching `opaqueCookie.ts`) so malformed non-hex keys fail fast for existing AES-256-GCM secrets (`totpDevices[]` and Cloudflare credentials).
  - Add `server/src/services/backupCodeService.ts` and REST endpoints under `/api/auth/2fa/backup-codes`:
    - `POST /api/auth/2fa/backup-codes/generate` (authenticated, requires `hasSecondFactor(user)`): generates 5 unique 8-digit numeric codes (`00000000`–`99999999`, displayed as `XXXX-XXXX`), hashes each individually with a fresh random salt via `crypto.scrypt`, atomically replaces all prior `backupCodes` entries on the user document, and returns the plaintext codes once in the response.
    - `POST /api/auth/2fa/backup-codes/verify` (gated by `eb_2fa` challenge cookie with `stage: 'pending-2fa'`): normalizes the submitted 8-digit code, checks unused entries with `crypto.scrypt` + `crypto.timingSafeEqual`, atomically marks the matched entry with `usedAt = new Date()`, clears `eb_2fa`, and issues the session cookie.
  - Automatically clear `user.backupCodes` whenever the user removes their last remaining 2FA factor (`removeTotp` in `totpController.ts` or `removePasskey` in `passkeyController.ts` leaving zero confirmed TOTP devices and zero passkeys). As long as at least one TOTP device or passkey remains, backup codes are preserved.
  - Expose only non-sensitive metadata (`backupCodesRemaining: number`, `backupCodesTotal: number`) in `toUserPayload(user)` and `USER_ME_SELECT` — never return `hash`, `salt`, or plaintext codes from `/api/auth/me`.
  - Add a Backup Codes management card inside `TwoFactorSection` in `client/src/app/(dashboard)/settings/page.tsx`: displays remaining count, lets authenticated users with 2FA enabled generate/regenerate 5 codes, shows plaintext codes once (with copy/download controls and a warning that they will not be shown again), and confirms before regenerating because all old codes are invalidated immediately.
  - Add backup code sign-in support in `client/src/components/auth/GoogleAuthPanel.tsx` as a `'backup'` stage (dedicated 8-digit input — does not alter `OtpInput.tsx`'s 6-digit auto-submit contract) reachable from the `"Try another way"` chooser whenever `'backup'` is in `methods` (including when the user has 1 primary method + backup codes).
- **Update invariants and documentation (user-approved exception)**:
  - Update root `AGENTS.md`, `ARCHITECTURE.md`, and `openspec/config.yaml` to reflect that salted `scrypt`-hashed one-time backup codes are supported for sign-in recovery (while SMS and email OTP remain disallowed).
  - Correct existing doc drift noticed during inspection (`stage: 'pending-2fa'` and `user.passkeys` vs the older `stage: '2fa_required'` and `passkeyCredentials[]` strings in docs).

### In Scope
- `server/`: `totpController.ts`, `passkeyController.ts`, `User.ts`, `encryption.ts`, `index.ts`, `authSession.ts`, `authController.ts`, `authRoutes.ts`, `authValidators.ts`, new `backupCodeService.ts`, new `backupCodeController.ts`, unit and integration tests.
- `client/`: `settings/page.tsx`, `GoogleAuthPanel.tsx`, `AuthContext.tsx`, `api.ts`, `types/api.ts`, unit/component tests.
- Docs/config: `AGENTS.md`, `ARCHITECTURE.md`, `openspec/config.yaml`.

### Out of Scope
- SMS OTP, email OTP, or password-based authentication.
- Adding `bcrypt` / `bcryptjs` or any external hashing package (uses Node built-in `crypto.scrypt`).
- Using backup codes to remove TOTP devices or passkeys (backup codes are for sign-in 2FA challenges only).
- Changing passkey removal verification behavior (`removePasskey` only gains automatic `backupCodes` cleanup when the last 2FA factor is removed).
- Key rotation tooling for existing `ENCRYPTION_KEY`-encrypted records.

## Capabilities

### New Capabilities
- `totp-device-removal`: Authorizing removal of an enrolled TOTP authenticator app using a valid 6-digit code from any confirmed TOTP device (including the device being removed), preserving lost-device removal and replay protection.
- `two-factor-backup-codes`: Generating, regenerating, hashing with salted `crypto.scrypt`, displaying once, auto-clearing when all 2FA factors are removed, reporting remaining counts, and redeeming single-use 8-digit numeric backup codes during the sign-in 2FA challenge (`eb_2fa`).

### Modified Capabilities
<!-- No existing specs exist under openspec/specs/. -->

## Impact

- **Subsystems**: `server/`, `client/`, root governance/architecture docs (`AGENTS.md`, `ARCHITECTURE.md`, `openspec/config.yaml`). No changes to `k8s/`, MCP tools, or Cloudflare Worker templates.
- **Dependencies**: None added (uses Node built-in `crypto.scrypt`, `crypto.randomInt`, `crypto.randomBytes`, and `crypto.timingSafeEqual`).
- **API contracts**:
  - Modified behavior (backward-compatible payload): `POST /api/auth/2fa/remove` accepts codes from any confirmed TOTP device instead of rejecting the target device's own code when multiple devices exist.
  - Modified behavior: `POST /api/auth/2fa/remove` and `POST /api/auth/2fa/passkey/remove` clear `backupCodes` when no confirmed TOTP device or passkey remains.
  - New endpoints: `POST /api/auth/2fa/backup-codes/generate`, `POST /api/auth/2fa/backup-codes/verify`.
  - Extended response payload: `User` payload includes `backupCodesRemaining` (number) and `backupCodesTotal` (number); `TwoFactorChallenge.methods` may include `'backup'`.
- **Database**: Adds optional `backupCodes` subdocument array on `users` collection (default `[]`). No index changes or drops required; backward-compatible with existing user documents.
- **Governance / invariant override**: Explicitly approved by the user to allow one-time `scrypt`-hashed backup codes despite the prior "no recovery codes" invariant in `AGENTS.md`, `ARCHITECTURE.md`, and `openspec/config.yaml`. No `git commit`/`git push`, index drops, or live Cloudflare mutations.
