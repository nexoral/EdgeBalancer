# Tasks

## 1. Active Plan View Component

- [x] 1.1 Create `client/src/components/dashboard/ActivePlanView.tsx` implementing the Apple-inspired active subscription view using existing CSS variables from `client/src/app/globals.css`, `<MotionConfig reducedMotion="user">`, and `framer-motion` (animated hero SVG entitlements ring, shared `layoutId` segmented filter bar for `All`, `Load Balancers`, `API Gateways`, and `Unified Platform`, balanced grouped inset lists preserving all 21 feature titles/categories/hints/states, and the 4-tier `Upgrade your plan` grid with exact diff math, disabled downgrade state, policy disclaimer, error banner, and polling message). Verify the component compiles cleanly with no hardcoded hex palette colors and preserves every piece of existing copy.
- [x] 1.2 Add unit tests in `client/src/__tests__/components/dashboard/ActivePlanView.test.tsx` covering: (a) `pro-annual` renders `PRO ACTIVE`, expiry date, countdown, `21 / 21 Unlocked`, all 21 feature titles, `CURRENT` on `Pro (Annual)`, and `Downgrade not available` on lower plans; (b) `student` renders locked Pro items with hints and fires `onUpgrade` for higher plans; (c) category filter tabs narrow displayed groups and `All` restores all three groups.

## 2. Integrate Into `/pro` Page

- [x] 2.1 Update `client/src/app/(dashboard)/pro/page.tsx` to render `<ActivePlanView />` when `isActive` is true, move `LB_FEATURE_SPECS`, `GATEWAY_FEATURE_SPECS`, and `UNIFIED_FEATURE_SPECS` (or share them cleanly with zero duplication), and replace `(window as any).__upgradeMode` / `(window as any).__upgradePlan` with explicit React state (`isUpgradeCheckout`). Verify the unsubscribed view, phone consent modal, success screen, Cashfree checkout, and verification polling logic remain unchanged.

## 3. Verification & Knowledge Graph

- [x] 3.1 Run `cd client && npx tsc --noEmit && npm test -- --runInBand` (after confirming test execution permission if requested) and verify zero TypeScript errors and all tests pass.
- [x] 3.2 Run `python3 -c "from graphify.watch import _rebuild_code; from pathlib import Path; _rebuild_code(Path('.'))"` to refresh the Graphify knowledge graph after code edits.

## Workflow follow-up

- Do not run `git commit` or `git push` without explicit user approval (confirm message, branch, and remote first).
- Archive the change with `/openspec-archive-change` once verified in live browser (light + dark mode, desktop + mobile).
