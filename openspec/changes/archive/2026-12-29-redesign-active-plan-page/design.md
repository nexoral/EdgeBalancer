# Design

## Context

The active subscription view inside [client/src/app/(dashboard)/pro/page.tsx](file:///home/ankan/Documents/Projects/EdgeBalancer/client/src/app/(dashboard)/pro/page.tsx) (lines 423–884) currently uses inline styles with hardcoded colors (`#10b981`, `#3b82f6`, `#a855f7`, `#f59e0b`, `#6366f1`), heavy nested borders, repetitive per-row status pills, a glowing status dot, and an unbalanced 2-column grid (`minmax(480px, 1fr)`) where 3 Load Balancer items sit beside 11 API Gateway items.

Meanwhile, [client/src/app/globals.css](file:///home/ankan/Documents/Projects/EdgeBalancer/client/src/app/globals.css) already defines the EdgeBalancer Apple Design System tokens (`--bg`, `--bg-1`, `--bg-2`, `--bg-3`, `--line`, `--line-2`, `--text`, `--text-2`, `--text-3`, `--accent`, `--green`, `--green-dim`, `--orange`, `--red`, `--radius-*`, `--shadow*`, `--glass`, `--specular-top`) in both light and dark themes, and `framer-motion` v12 is already installed and used with `<MotionConfig reducedMotion="user">` across `payments`, `settings`, `ai-runs`, `mcp`, and `Sidebar`.

## Goals / Non-Goals

**Goals:**
- Deliver a calm, Apple-inspired active subscription view that communicates plan status, remaining tenure, and unlocked capabilities at a glance.
- Eliminate the 3-vs-11 empty whitespace imbalance and narrow-viewport horizontal overflow.
- Use smooth, restrained Framer Motion animations (entrance stagger, shared-element `layoutId` segmented filter pill, animated SVG entitlements ring, subtle `AnimatePresence` filter transitions) respecting `reducedMotion="user"`.
- Preserve 100% of existing information, feature definitions, upgrade math, error/polling messages, phone consent modal, and Cashfree checkout behavior.
- Reuse existing CSS tokens and `Icons` without adding any npm packages or touching `server/`.

**Non-Goals:**
- Redesigning the unsubscribed pricing cards (`isActive === false`), phone modal, or payment success screen.
- Adding or modifying backend APIs, Cashfree verification logic, or database schemas.
- Introducing new marketing copy or removing existing policy disclaimers.

## Decisions

### 1. Visual Architecture — Apple System Settings / Bento Hierarchy
- **Max width & breathing room**: Center the active plan content in a clean `maxWidth: 1080`, `margin: '0 auto'` column with responsive padding and generous vertical rhythm (`28px–36px` between sections).
- **Status Hero Card**:
  - Soft glass/elevated surface (`var(--bg-1)`, `1px solid var(--line)`, `var(--radius-xl)`, `var(--shadow)` + subtle `var(--specular-top)`), with NO harsh gradient top stripe or neon glowing dot.
  - Left side: Crisp semantic status pill (`PRO ACTIVE` / `PRO TRIAL ACTIVE` / `LITE ACTIVE` using `var(--green-dim)` and `var(--green)`), bold tight-tracked `Subscription Active` heading, formatted expiry date, live countdown pill, and the forfeiture note in clean secondary typography (`var(--text-2)` / `var(--text-3)`).
  - Right side: Compact, animated SVG progress ring (`56px–64px`) displaying `X / Y` unlocked with a smooth stroke-dashoffset animation (`framer-motion`), plus `Unlocked` label.
- **Segmented Category Control**:
  - Apple-style capsule segmented bar (`var(--bg-2)`, `1px solid var(--line)`, rounded pill) with 4 tabs: `All (21)`, `Load Balancers (3)`, `API Gateways (11)`, `Unified Platform (7)`.
  - Uses Framer Motion `layoutId="pro-entitlement-tab"` on the active elevated pill (`var(--bg)`, `var(--shadow-sm)`), giving fluid tactile feedback on click.
  - Displays the existing breakdown line (`A Balancer · B Gateway · C Unified Active`) cleanly beside the control on desktop and stacked on mobile.
- **Grouped Inset Entitlement Lists (No Box-Inside-Box Clutter)**:
  - Each service group (`Load Balancers`, `API Gateways`, `Unified Platform`) renders as a single clean rounded surface (`var(--bg-1)`, `1px solid var(--line)`, `var(--radius-xl)`, `var(--shadow-sm)`) with a crisp section header (monochrome/soft-tinted icon chip, group title, subtitle, and `X / Y Unlocked` tabular counter).
  - Inside `All` view, stack the groups cleanly (or place `Load Balancers` + `Unified Platform` gracefully? Best balance: full-width grouped inset cards using a responsive multi-column **internal** grid where rows sit separated by hairline dividers or ultra-subtle spacing with no individual thick outer borders — Load Balancers in a crisp 3-column horizontal row on desktop so all 3 fill 100% width with zero orphans; API Gateways in a balanced 2-column grouped list; Unified Platform in a clean 2-column grouped list).
  - Each row shows: soft icon tile (using `var(--bg-2)` and `var(--text)` when unlocked, muted when locked), bold title, concise category (or `var(--orange)` locked hint when locked), and a minimal semantic status indicator (clean checkmark icon + `Active` text in `var(--green)`, or lock icon + `Locked` text in `var(--orange)`) instead of chunky bordered pills on every single card.
- **Upgrade Your Plan Section**:
  - Clean 4-card responsive grid (`repeat(auto-fit, minmax(220px, 1fr))`) matching Apple's calm pricing tier aesthetic: subtle hairline borders (`var(--line)`), highlighted ring for `CURRENT` (`1.5px solid var(--green)`), crisp typography with tabular numerals (`₹49`, `₹470`, `₹299`, `₹2,870`), solid `var(--accent)` primary button for upgrades instead of loud purple-blue gradients, muted `Downgrade not available` state, and the exact policy disclaimer callout underneath in `var(--bg-2)`.

### 2. Clean React State for Upgrade Mode
- Replace `(window as any).__upgradeMode` and `(window as any).__upgradePlan` with `const [isUpgradeCheckout, setIsUpgradeCheckout] = useState(false);`.
- Clicking a plan in the unsubscribed view sets `isUpgradeCheckout(false)`.
- Clicking an upgrade button in the active view sets `isUpgradeCheckout(true)` and preserves the exact existing phone check behavior: wait—currently the active upgrade click ALWAYS clears `phone` and opens the modal even if `user.phoneNumber` exists; we will preserve existing behavior cleanly (`setSelectedPlan(p.key)`, `setError('')`, `setPhone(user?.phoneNumber?.trim() || '')`, `setPhoneConsent(false)`, `setShowModal(true)` or keep `setPhone('')`? Actually pre-filling `user?.phoneNumber?.trim() || ''` is strictly nicer and matches `handleBuyClick`; if `phone` is already saved, `phoneConsent` isn't re-required by line 287).

### 3. Minimal File Structure (Ponytail Rule)
- Keep all `ALL_FEATURES`, `LB_FEATURE_SPECS`, `GATEWAY_FEATURE_SPECS`, `UNIFIED_FEATURE_SPECS`, and `formatRemainingTime` untouched so zero copy drifts.
- Extract the active-plan presentation into `client/src/components/dashboard/ActivePlanView.tsx` so:
  - `pro/page.tsx` shrinks by ~460 lines and stays focused on auth, checkout, polling, and modal orchestration.
  - `ActivePlanView.tsx` is easy to test directly in Jest without mocking Cashfree or polling timers.
- Add a focused test file `client/src/__tests__/components/dashboard/ActivePlanView.test.tsx` verifying:
  - Pro Annual renders `PRO ACTIVE`, expiry date, countdown, `21 / 21 Unlocked`, all 21 titles, `CURRENT` on `Pro (Annual)`, and `Downgrade not available` on lower plans.
  - Lite renders locked items with upgrade hints and invokes `onUpgrade(planKey)` when clicking an upgrade button.
  - Category filter tabs filter groups cleanly and `All` restores all three groups.

### 4. Animation & Performance Discipline
- Wrap `ActivePlanView` in `<MotionConfig reducedMotion="user">`.
- Animate only GPU-composited properties (`opacity`, `transform`) plus the small hero SVG ring `strokeDashoffset` on mount.
- Avoid heavy `backdrop-filter` blur on 21 individual feature items (keep blur minimal/off on repeated list rows so scrolling stays 60fps on laptops and mobile).
- Keep staggered entrance crisp (`0.03s–0.05s`, cubic-bezier `[0.16, 1, 0.3, 1]`, matching `globals.css`).

## Risks / Trade-offs

- **Risk**: `framer-motion` animations inside Jest tests may need `MotionConfig reducedMotion="user"` or standard mocks.
  - **Mitigation**: Existing client Jest tests already render components using `framer-motion` (e.g., `Sidebar.test.tsx`). Run `npx tsc --noEmit && npm test -- --runInBand` (after user approval) during implementation.
- **Risk**: Replacing `window.__upgradeMode` with React state could inadvertently alter checkout if a stale closure ran.
  - **Mitigation**: Read `isUpgradeCheckout` directly inside `handleConfirmBuy` (or pass an explicit `upgradeMode` argument from the modal submit handler) and clear it on close/completion/error.
- **Trade-off**: Using a single-column vertical flow for the 3 service groups trades a slightly taller scroll on ultra-wide monitors for dramatically better balance (no 3-vs-11 whitespace gap), effortless scanning, and zero horizontal overflow on laptops/tablets/mobile.
