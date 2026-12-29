# active-plan-status-view Specification

## Purpose

Defines the active subscription status and entitlements view on `/pro` so subscribed users see their plan tier, expiry timeline, unlocked capabilities across Load Balancers, API Gateways, and Unified Platform, and upgrade options in a clean, full-width, accessible layout with no loss of information.

## Requirements

### Requirement: Subscription Status Hero
When a signed-in user has an active subscription on `/pro`, the page SHALL display a calm status hero containing the plan tier badge (`PRO ACTIVE`, `PRO TRIAL ACTIVE`, or `LITE ACTIVE`), the heading `Subscription Active`, the formatted expiry date, the live remaining-time countdown, the forfeiture notice (`full tenure applies from any future upgrade, remaining days forfeited`), and the total unlocked entitlements count (`X / Y Unlocked`) with a proportional visual progress indicator.

#### Scenario: Active Pro Annual subscription renders complete status summary
- **WHEN** a user with `plan: 'pro-annual'`, `isSubscribed: true`, and a future `planExpiresAt` opens `/pro`
- **THEN** the hero displays `PRO ACTIVE`, `Subscription Active`, the formatted expiry date, the live remaining-time countdown, the forfeiture notice, and `21 / 21 Unlocked`

#### Scenario: Countdown updates without page reload
- **WHEN** the active plan view remains open across a 60-second interval
- **THEN** the remaining-time countdown updates automatically to reflect the remaining duration

### Requirement: Interactive Entitlement Category Filtering
The active plan view SHALL display the breakdown summary (`A Balancer · B Gateway · C Unified Active`) and provide an accessible category selector with `All`, `Load Balancers`, `API Gateways`, and `Unified Platform` options so users can view all groups together or focus on a single service group without losing any feature information.

#### Scenario: Default view shows all three entitlement groups
- **WHEN** the active plan view loads
- **THEN** `All` is selected by default and all 3 Load Balancer items, 11 API Gateway items, and 7 Unified Platform items are rendered with their exact titles, categories, and unlocked or locked states

#### Scenario: Filtering narrows displayed entitlements to one group
- **WHEN** the user selects `Load Balancers`, `API Gateways`, or `Unified Platform`
- **THEN** only the selected group's entitlements are displayed while the hero summary and upgrade section remain visible

### Requirement: Complete Preservation of Entitlement Details
Every feature entitlement item across Load Balancers (3), API Gateways (11), and Unified Platform (7) SHALL retain its exact plan-specific title, category description (or locked hint when unavailable on the current tier), icon, and clear visual unlocked or locked state using the theme's semantic design tokens.

#### Scenario: Lite subscriber sees locked Pro features with hints
- **WHEN** a user with `plan: 'student'` or `plan: 'student-annual'` views `/pro`
- **THEN** unlocked features show their category and active indicator while locked features remain clearly visible with their locked indicator and upgrade hint (for example, `Requires Pro Plan`)

#### Scenario: Pro or Trial subscriber sees all features unlocked
- **WHEN** a user with `plan: 'pro'`, `plan: 'pro-annual'`, or `plan: 'trial'` views `/pro`
- **THEN** all 21 entitlements across Load Balancers, API Gateways, and Unified Platform render as unlocked

### Requirement: Plan Upgrade Grid and Policy Preservation
The active plan view SHALL include an `Upgrade your plan` section showing `Pay only the difference between plans`, all 4 plan tiers (`Lite`, `Lite (Annual)`, `Pro`, `Pro (Annual)`), the active plan's `CURRENT` state, upgrade difference math and checkout triggers, disabled `Downgrade not available` states for lower tiers, and the full upgrade/forfeiture/downgrade policy disclaimer.

#### Scenario: Active Pro Annual user sees current plan and disabled downgrades
- **WHEN** a user with `plan: 'pro-annual'` views the upgrade section
- **THEN** `Pro (Annual)` is marked `CURRENT` with a disabled button and `Lite`, `Lite (Annual)`, and `Pro` display `Downgrade not available`

#### Scenario: Active Lite user triggers upgrade checkout flow
- **WHEN** a user with `plan: 'student'` clicks an upgrade action (for example, `Pro` or `Pro (Annual)`)
- **THEN** the checkout flow opens in upgrade mode for that selected plan and invokes the upgrade order endpoint with Cashfree verification and polling intact

### Requirement: Responsive Layout and Reduced-Motion Accessibility
The active plan view SHALL adapt cleanly across desktop, tablet, and mobile viewports without horizontal overflow and SHALL respect the user's `prefers-reduced-motion` preference. Both light and dark themes SHALL maintain high contrast using the application's semantic CSS variables.

#### Scenario: Reduced motion disables non-essential animations
- **WHEN** the user's environment sets `prefers-reduced-motion: reduce`
- **THEN** entrance, filter-pill, and progress-ring transitions settle cleanly without distracting motion
