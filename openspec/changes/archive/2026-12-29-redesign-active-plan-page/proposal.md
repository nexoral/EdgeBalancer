# Proposal

## Why

On the Edge Pro dashboard page (`/pro`), users with an active subscription (especially Pro Annual) see a cluttered, outdated status view built with nested bordered boxes, hardcoded hex gradients, zero motion, and an unbalanced side-by-side grid (`minmax(480px, 1fr)` with 3 Load Balancer items next to 11 API Gateway items). Redesigning this active-plan view with EdgeBalancer's Apple design system tokens and calm Framer Motion transitions makes entitlements effortless to understand and scan while preserving 100% of existing information, pricing rules, and checkout behavior.

## What Changes

- Redesign the active subscription (`isActive === true`) view in [pro/page.tsx](file:///home/ankan/Documents/Projects/EdgeBalancer/client/src/app/(dashboard)/pro/page.tsx) (optionally extracting a focused presentational component `ActivePlanView.tsx` under `client/src/components/dashboard/` only if it keeps the page cleaner and easier to test).
- Replace hardcoded colors (`#10b981`, `#3b82f6`, `#a855f7`, `#f59e0b`, `#6366f1`), glowing dots, gradient top bars, and repetitive per-row `Active`/`Locked` pills with the existing Apple CSS variables in [globals.css](file:///home/ankan/Documents/Projects/EdgeBalancer/client/src/app/globals.css) (`--bg`, `--bg-1`, `--bg-2`, `--line`, `--line-2`, `--text`, `--text-2`, `--text-3`, `--accent`, `--green`, `--green-dim`, `--orange`, `--shadow-sm`, `--shadow`, `--glass`, `--specular-top`).
- Introduce a calm, Apple-inspired layout hierarchy:
  - Clean subscription status hero with plan badge, heading, exact expiry timestamp, live remaining-time countdown, forfeiture policy line, and an animated SVG entitlements progress ring (`X / Y Unlocked`).
  - Interactive category filter/segment control (`All`, `Load Balancers`, `API Gateways`, `Unified Platform`) with Framer Motion shared `layoutId` pill indicator and smooth content transitions.
  - Balanced Bento / grouped inset list layout (Apple System Settings style) eliminating the 3-vs-11 empty void and preventing narrow-viewport overflow; every row preserves its icon, title, category/hint, and clear unlocked/locked status indicator without box-inside-box clutter.
  - Clean, scannable `Upgrade your plan` section preserving all 4 plan tiers, current-plan badge, upgrade difference math, downgrade-disabled state, and policy disclaimer.
- Wrap the active view in `<MotionConfig reducedMotion="user">` matching existing dashboard pages (`payments`, `settings`, `ai-runs`, `mcp`, `Sidebar`).
- Replace the `(window as any).__upgradeMode` mutable global flag with clean React state inside `ProPage` so upgrade checkout stays reliable and explicit.
- **No information removed**: Every single title, category, locked hint, counter, disclaimer, expiry date, countdown, plan price, duration, upgrade savings note, error state, polling state, phone consent modal, and loading overlay remains intact.

### Scope Boundaries

- **In Scope**: Active subscription (`isActive === true`) UI on `client/src/app/(dashboard)/pro/page.tsx` and targeted component unit tests under `client/src/__tests__/`.
- **Out of Scope**:
  - Backend APIs, controllers, models, pricing math, or Cashfree checkout integration (`server/` is completely untouched).
  - The unsubscribed pricing comparison view (`isActive === false`), phone consent modal copy/logic, and success redirect view.
  - New npm dependencies (`framer-motion` 12.38 is already installed).
  - MongoDB indexes, Cloudflare Worker templates, MCP, or auth/2FA flows.

## Capabilities

### New Capabilities
- `active-plan-status-view`: Clean, accessible, Apple-inspired active subscription status and entitlements view on `/pro` that preserves all plan metadata, feature capabilities, upgrade/downgrade rules, and Cashfree checkout behavior.

### Modified Capabilities
<!-- None — no existing spec covers the /pro active subscription view. -->

## Impact

- **Affected Subsystem**: `client/` only (`client/src/app/(dashboard)/pro/page.tsx`, optional `client/src/components/dashboard/ActivePlanView.tsx`, and new component test file under `client/src/__tests__/components/dashboard/`).
- **API / DB / Infra Impact**: None. Zero changes to REST contracts, MongoDB schemas/indexes, Redis locks, or Cloudflare deployment flows.
- **Governance**: No governance-gated actions (no DB drops, no live Cloudflare mutations, no breaking changes, no new dependencies).
