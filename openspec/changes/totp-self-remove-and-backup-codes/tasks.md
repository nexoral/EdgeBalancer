# Tasks

## 1. Encryption Validation & Data Model

- [ ] 1.1 Tighten `ENCRYPTION_KEY` validation in `server/src/utils/encryption.ts` and `server/src/index.ts` to trim and match `/^[0-9a-fA-F]{64}$/` (matching `opaqueCookie.ts`), and add unit tests in `server/src/__tests__/unit/encryption.test.ts` verifying non-hex 64-char keys and whitespace-padded keys throw.
- [ ] 1.2 Add `IBackupCode`, `BackupCodeSchema`, and `backupCodes` (default `[]`) to `server/src/models/User.ts` with fields `{ hash, salt, usedAt }` and verify TypeScript compilation with `cd server && npx tsc --ignoreDeprecations 6.0 --noEmit`.

## 2. Backend TOTP Self-Removal & Last-Factor Cleanup

- [ ] 2.1 Update `removeTotp` in `server/src/controllers/totpController.ts` to verify against `confirmedDevices(user)` (including the device being removed) and update the multi-device error message to state that any enrolled authenticator app's code is accepted; verify with updated assertions in `server/src/__tests__/integration/totp.test.ts` covering self-removal with multiple devices, lost-device removal using another app, last-device removal, and replay rejection.
- [ ] 2.2 Clear `user.backupCodes` automatically inside both `removeTotp` (`server/src/controllers/totpController.ts`) and `removePasskey` (`server/src/controllers/passkeyController.ts`) whenever `!hasSecondFactor(user)` after deleting the device/passkey; verify with integration tests that backup codes persist while ≥1 TOTP device or passkey remains and are wiped to `[]` when the very last 2FA factor is removed.

## 3. Backend Backup Codes Service, Routes & Session Contract

- [ ] 3.1 Create `server/src/services/backupCodeService.ts` using Node built-ins (`crypto.randomInt`, `crypto.randomBytes`, `crypto.scrypt`, `crypto.timingSafeEqual`): generate 5 unique 8-digit numeric codes (display `XXXX-XXXX`), normalize by stripping spaces/hyphens and validating `/^\d{8}$/`, hash each with a unique 16-byte salt via `scrypt`, implement `replaceBackupCodes(userId)` atomic replacement and `consumeBackupCode(userId, rawCode)` atomic `findOneAndUpdate` guarding `usedAt: null`; add `server/src/__tests__/unit/backupCodeService.test.ts` verifying uniqueness, 8-digit format, salted `scrypt` hashing (distinct salts, non-plaintext), normalization, and reuse rejection.
- [ ] 3.2 Add `backupCodeValidation` in `server/src/middleware/validators/authValidators.ts` (strip spaces/hyphens, require `/^\d{8}$/`), and add `hasUnusedBackupCodes(user)` + `backupCodesRemaining` / `backupCodesTotal` fields in `server/src/utils/authSession.ts` (`toUserPayload`) while keeping `availableMethods(user)` / `hasSecondFactor(user)` limited to `'passkey' | 'totp'`. Add `backupCodes.usedAt` to `USER_ME_SELECT` and include `'backup'` in the login challenge `methods` list inside `server/src/controllers/authController.ts` only when `hasSecondFactor(user) && hasUnusedBackupCodes(user)`.
- [ ] 3.3 Create `server/src/controllers/backupCodeController.ts` (`generateBackupCodes`, `verifyBackupCodeLogin`) and register `POST /api/auth/2fa/backup-codes/generate` (`STRICT`, `[authenticate, generateBackupCodes]`) and `POST /api/auth/2fa/backup-codes/verify` (`STRICT`, `[...backupCodeValidation, verifyBackupCodeLogin]`) in `server/src/routes/authRoutes.ts`; add `server/src/__tests__/integration/backupCodes.test.ts` verifying generation (5 unique 8-digit codes, salted `scrypt` hashes in DB, requires active 2FA, rejects unauthenticated/staged token), regeneration invalidation, `/api/auth/me` secret non-exposure, login challenge `methods`, single-use redemption, concurrent double-redemption (only one `200`), malformed format (`400`), and invalid/missing `eb_2fa` rejection (`401`).

## 4. Client Types, API, Settings UI & Sign-In Challenge

- [ ] 4.1 Update `client/src/types/api.ts` (add `ChallengeMethod = SecondFactorMethod | 'backup'`, widen `TwoFactorChallenge.methods`, add `backupCodesRemaining?` and `backupCodesTotal?` on `User`), `client/src/lib/api.ts` (`generateBackupCodes`, `verifyBackupCode`), and `client/src/contexts/AuthContext.tsx` (`verifyBackupCode`); verify with `cd client && npx tsc --noEmit`.
- [ ] 4.2 Update `client/src/app/(dashboard)/settings/page.tsx`: update `TotpCard` multi-device removal prompt copy to accept any enrolled app (including the one being removed), remove stale `"No static recovery codes — enroll a spare device"` copy in `TwoFactorSection`, and add `BackupCodesCard` showing remaining/total counts, generate/regenerate actions (confirming with `ConfirmModal` before invalidating existing codes), and an in-memory one-time reveal panel showing `XXXX-XXXX` codes with Copy All and Download `.txt` buttons.
- [ ] 4.3 Update `client/src/components/auth/GoogleAuthPanel.tsx` to add a `'backup'` stage with a dedicated 8-digit numeric input (`inputMode="numeric"`, strips non-digits up to 8) and submit button (without modifying `OtpInput.tsx`), listed inside the `"Try another way"` chooser whenever `'backup'` is in `methods` (including when 1 primary method + backup codes exist) and never auto-selected as default; update `client/src/__tests__/components/auth/GoogleAuthPanel.test.tsx` to cover `"Try another way"` showing backup codes and redeeming an 8-digit code, and verify `OtpInput.test.tsx` still passes unchanged.

## 5. Documentation & Invariant Updates

- [ ] 5.1 Update root `AGENTS.md`, `ARCHITECTURE.md`, and `openspec/config.yaml` to reflect user-approved `scrypt`-hashed one-time backup codes (sign-in only, SMS/email OTP still disallowed) and fix doc drift (`stage: 'pending-2fa'` and `passkeys`). Verify `openspec doctor` passes with zero warnings.

## 6. Full Verification & Graphify Rebuild

- [ ] 6.1 Run full server verification: `cd server && npx tsc --ignoreDeprecations 6.0 --noEmit && npm run build && npm test`.
- [ ] 6.2 Run full client verification: `cd client && npx tsc --noEmit && npm test -- --runInBand`.
- [ ] 6.3 Rebuild the Graphify knowledge graph: `python3 -c "from graphify.watch import _rebuild_code; from pathlib import Path; _rebuild_code(Path('.'))"`.

## Workflow follow-up

- Ask user permission before any `git commit` or `git push`.
- Archive the change (`openspec archive`) after implementation and verification are complete.
