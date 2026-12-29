# two-factor-backup-codes Specification

## Purpose

Provides 5 unique, one-time-shown 8-digit numeric backup codes stored as salted `crypto.scrypt` hashes for sign-in 2FA recovery, automatically clearing them when the last primary 2FA factor is removed.

## Requirements

### Requirement: Backup codes are stored as salted one-way hashes
The system SHALL store each backup code as a salted `crypto.scrypt` one-way hash (`{ hash, salt, usedAt }`) with a unique random salt per code. Plaintext codes, hashes, and salts MUST never be logged or returned by `/api/auth/me`. `ENCRYPTION_KEY` validation MUST enforce `/^[0-9a-fA-F]{64}$/` at startup and on existing AES-256-GCM calls.

#### Scenario: User profile response omits backup code hashes and salts
- **WHEN** an authenticated user calls `GET /api/auth/me` or receives a `user` payload from auth/2FA endpoints
- **THEN** the response includes only `backupCodesRemaining` (count where `usedAt === null`) and `backupCodesTotal` and never includes `backupCodes`, `hash`, `salt`, or plaintext codes

#### Scenario: Reject non-hex 64-character ENCRYPTION_KEY
- **WHEN** `ENCRYPTION_KEY` is 64 characters long but contains non-hex characters or surrounding whitespace that fails `/^[0-9a-fA-F]{64}$/` after trimming
- **THEN** server startup exits non-zero and `encrypt()`/`decrypt()` throw an error indicating `ENCRYPTION_KEY` must be a 64-character hex string

### Requirement: Generate and regenerate 5 unique 8-digit backup codes
An authenticated user with at least one active second factor (confirmed TOTP device or registered passkey) SHALL be able to call `POST /api/auth/2fa/backup-codes/generate` to receive 5 unique 8-digit numeric codes once. Each call MUST atomically replace all previous backup codes.

#### Scenario: First-time generation succeeds for user with 2FA enabled
- **WHEN** an authenticated user with at least one confirmed TOTP device or passkey calls `POST /api/auth/2fa/backup-codes/generate`
- **THEN** the system returns HTTP `200` with `{ success: true, data: { codes: string[], user }, message }`, where `codes` contains 5 unique 8-digit numeric codes (displayed as `XXXX-XXXX`), each stored as a salted `scrypt` hash with `usedAt: null`, and `user.backupCodesRemaining` equals `5`

#### Scenario: Regeneration invalidates all previous codes
- **WHEN** an authenticated user who already has unused or partially used backup codes calls `POST /api/auth/2fa/backup-codes/generate`
- **THEN** all previous backup code entries are replaced by 5 new codes, `user.backupCodesRemaining` resets to `5`, and none of the previous codes can be redeemed during sign-in

#### Scenario: Generation rejected when 2FA is not enabled
- **WHEN** an authenticated user with zero confirmed TOTP devices and zero passkeys calls `POST /api/auth/2fa/backup-codes/generate`
- **THEN** the system returns HTTP `400` and does not store any backup codes

#### Scenario: Generation rejected when unauthenticated or holding staged token
- **WHEN** a caller without a valid session cookie or with a staged `eb_2fa` challenge cookie calls `POST /api/auth/2fa/backup-codes/generate`
- **THEN** the system returns HTTP `401`

### Requirement: Clear backup codes when the last 2FA factor is removed
The system SHALL keep a user's backup codes while at least one confirmed TOTP device or registered passkey remains. When removing a TOTP device or passkey leaves the user with zero confirmed TOTP devices and zero passkeys, the system MUST automatically clear all stored backup codes.

#### Scenario: Removing one 2FA factor while another remains preserves backup codes
- **WHEN** a user with two TOTP devices (or one TOTP device and one passkey) and 5 backup codes removes one factor
- **THEN** the remaining factor stays active and `backupCodesRemaining` remains `5`

#### Scenario: Removing the last 2FA factor clears all backup codes
- **WHEN** a user with only one remaining 2FA factor (last confirmed TOTP device or last passkey) and unused backup codes removes that factor
- **THEN** the system sets `backupCodes` to `[]`, returns `backupCodesRemaining: 0` and `backupCodesTotal: 0`, and disables 2FA for the account

### Requirement: Redeem a single-use 8-digit backup code at sign-in
During sign-in, `POST /api/auth/google` SHALL include `'backup'` in `methods` if and only if the user has an active primary factor and at least one unused backup code. `POST /api/auth/2fa/backup-codes/verify` SHALL verify the normalized 8-digit code in constant time, atomically mark it used, clear `eb_2fa`, and issue the session cookie.

#### Scenario: Valid unused 8-digit backup code completes sign-in and is consumed
- **WHEN** a user with a valid `eb_2fa` challenge cookie submits an unused 8-digit backup code (ignoring spaces and hyphens) to `POST /api/auth/2fa/backup-codes/verify`
- **THEN** the matched entry's `usedAt` is set atomically, `eb_2fa` is cleared, the session cookie is issued, `backupCodesRemaining` decrements by 1, and HTTP `200` is returned with `{ success: true, data: { user }, message }`

#### Scenario: Previously used backup code is rejected
- **WHEN** a user with a valid `eb_2fa` challenge cookie submits a backup code whose entry already has a non-null `usedAt`
- **THEN** the system returns HTTP `401`, does not issue a session cookie, and keeps `eb_2fa` intact

#### Scenario: Concurrent redemption of the same backup code succeeds only once
- **WHEN** two concurrent `POST /api/auth/2fa/backup-codes/verify` requests submit the same unused backup code for the same user
- **THEN** exactly one request succeeds with HTTP `200` and marks `usedAt`, and the other fails with HTTP `401`

#### Scenario: Invalid format, wrong code, or missing challenge cookie is rejected
- **WHEN** a caller submits a non-8-digit input, an unrecognized code, or lacks a valid `eb_2fa` cookie carrying `stage: 'pending-2fa'`
- **THEN** the system returns HTTP `400` (malformed format) or HTTP `401` (wrong code / missing challenge) and does not issue a session cookie

### Requirement: Settings and sign-in UI support backup codes
The Settings Backup Codes card SHALL show `backupCodesRemaining` / `backupCodesTotal`, confirm before regenerating existing codes, and display newly generated 8-digit codes once in memory with copy/download actions. `GoogleAuthPanel` SHALL expose the backup-code option under `"Try another way"` whenever `'backup'` is in `methods` without altering `OtpInput.tsx`.

#### Scenario: One-time codes shown immediately after generate and cleared on dismiss or reload
- **WHEN** a user generates or regenerates backup codes in Settings
- **THEN** all 5 plaintext 8-digit codes are displayed once in-memory with copy and download buttons and a warning that closing or leaving the page hides them permanently, and reloading Settings shows only the remaining count

#### Scenario: Regenerate requires confirmation when codes already exist
- **WHEN** a user with existing backup codes clicks Regenerate in Settings
- **THEN** the UI displays a confirmation dialog warning that all previous backup codes will be invalidated immediately before calling the generate endpoint

#### Scenario: Try another way shows backup code option even with one primary 2FA factor
- **WHEN** a user with 1 primary method (e.g. TOTP) and unused backup codes signs in
- **THEN** `GoogleAuthPanel` displays `"Try another way"`, includes the backup code option in the chooser, and provides a dedicated 8-digit numeric input (leaving `OtpInput.tsx` strictly 6-digit numeric auto-submit) that submits to `POST /api/auth/2fa/backup-codes/verify`
