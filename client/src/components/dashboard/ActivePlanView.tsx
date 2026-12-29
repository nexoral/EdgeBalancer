'use client';

import { useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { Icons } from '@/components/shared/Icons';

export type PlanType = 'trial' | 'student' | 'pro' | 'student-annual' | 'pro-annual';
export type PlanFeatureKey = 'free' | 'student' | 'pro';
type FilterTab = 'all' | 'balancers' | 'gateways' | 'unified';

export interface FeatureSpec {
  titleKey: string;
  category: string;
  icon: (p: { size?: number; stroke?: string; strokeWidth?: number }) => React.ReactElement;
  getTitle: (plan: PlanFeatureKey) => string;
  isUnlocked: (plan: PlanFeatureKey) => boolean;
  lockedHint?: string;
}

export const LB_FEATURE_SPECS: FeatureSpec[] = [
  {
    titleKey: 'balancers',
    category: 'Fleet Management',
    icon: Icons.Server,
    getTitle: (p) => (p === 'pro' ? 'Unlimited load balancers' : p === 'student' ? 'Up to 10 load balancers' : 'Up to 5 load balancers'),
    isUnlocked: () => true,
  },
  {
    titleKey: 'strategies',
    category: 'Traffic Routing Engine',
    icon: Icons.Flow,
    getTitle: () => 'All 7 traffic strategies',
    isUnlocked: () => true,
  },
  {
    titleKey: 'health',
    category: 'Uptime & Origin Probing',
    icon: Icons.Activity,
    getTitle: (p) => (p === 'pro' ? 'Unlimited Health Checks' : p === 'student' ? 'Health Checks (up to 5 LBs)' : 'Health Checks (up to 2 LBs)'),
    isUnlocked: () => true,
  },
];

export const GATEWAY_FEATURE_SPECS: FeatureSpec[] = [
  {
    titleKey: 'gw-count',
    category: 'Gateway Fleet',
    icon: Icons.Globe,
    getTitle: (p) => (p === 'pro' ? 'Unlimited API Gateways' : p === 'student' ? 'Up to 3 API Gateways' : '1 API Gateway'),
    isUnlocked: () => true,
  },
  {
    titleKey: 'gw-routes',
    category: 'Reverse Proxy Routing',
    icon: Icons.Flow,
    getTitle: (p) => (p === 'pro' ? 'Unlimited API Routes' : p === 'student' ? 'Up to 20 API Routes' : 'Up to 5 API Routes'),
    isUnlocked: () => true,
  },
  {
    titleKey: 'gw-jwt',
    category: 'Token Verification & RBAC',
    icon: Icons.Key,
    getTitle: (p) => (p === 'pro' ? 'JWT Auth + Downstream Claims' : p === 'student' ? 'JWT Auth + Route RBAC' : 'JWT Auth (Locked)'),
    isUnlocked: (p) => p !== 'free',
    lockedHint: 'Requires Lite or Pro',
  },
  {
    titleKey: 'gw-ratelimit',
    category: 'Traffic Protection',
    icon: Icons.Shield,
    getTitle: (p) => (p === 'pro' ? 'Unlimited Identity Rate Limits' : p === 'student' ? 'Identity Rate Limits (5 rules)' : 'IP Rate Limits (1 rule)'),
    isUnlocked: () => true,
  },
  {
    titleKey: 'gw-cache',
    category: 'Performance & Edge CDN',
    icon: Icons.Zap,
    getTitle: (p) => (p === 'pro' ? 'Edge Cache & Traffic Shadowing' : p === 'student' ? 'Semantic Caching (5 paths)' : 'Edge Caching (Locked)'),
    isUnlocked: (p) => p !== 'free',
    lockedHint: 'Requires Lite or Pro',
  },
  {
    titleKey: 'gw-bff',
    category: 'Microservice Aggregator',
    icon: Icons.Layers,
    getTitle: (p) => (p === 'pro' ? 'BFF Multi-Upstream Fan-Out' : 'BFF Microservice Fan-Out (Pro)'),
    isUnlocked: (p) => p === 'pro',
    lockedHint: 'Requires Pro Plan',
  },
  {
    titleKey: 'gw-shaping',
    category: 'Payload Transformation',
    icon: Icons.Edit,
    getTitle: (p) => (p === 'pro' ? 'Unlimited Payload Reshaping' : p === 'student' ? 'Body Shaping (5 routes)' : 'Basic Body Stripping (1 route)'),
    isUnlocked: () => true,
  },
  {
    titleKey: 'gw-schema',
    category: 'Edge Contract Validation',
    icon: Icons.Check,
    getTitle: (p) => (p === 'pro' ? 'Unlimited Schema Validation' : p === 'student' ? 'Contract Checks (5 routes)' : 'Basic Field Checks (1 route)'),
    isUnlocked: () => true,
  },
  {
    titleKey: 'gw-security',
    category: 'Access Policies & WAF Rules',
    icon: Icons.Lock,
    getTitle: (p) => (p === 'pro' ? 'Unlimited Header & IP Rules' : p === 'student' ? '10 Header & 20 IP Rules' : '3 Header & 5 IP Rules'),
    isUnlocked: () => true,
  },
  {
    titleKey: 'gw-mocks',
    category: 'API Stubs & Prototyping',
    icon: Icons.Copy,
    getTitle: (p) => (p === 'pro' ? 'Unlimited Mock Routes' : p === 'student' ? 'Up to 10 Mock Routes' : 'Up to 2 Mock Routes'),
    isUnlocked: () => true,
  },
  {
    titleKey: 'gw-canary',
    category: 'Phased Release Engineering',
    icon: Icons.Refresh,
    getTitle: () => 'Canary Splits & Traffic Shadowing',
    isUnlocked: (p) => p === 'pro',
    lockedHint: 'Requires Pro Plan',
  },
];

export const UNIFIED_FEATURE_SPECS: FeatureSpec[] = [
  {
    titleKey: 'history',
    category: 'Audit Logs & Version Snapshots',
    icon: Icons.History,
    getTitle: () => 'Deployment History & Snapshots',
    isUnlocked: () => true,
  },
  {
    titleKey: 'pause-resume',
    category: 'Fleet Lifecycle Controls',
    icon: Icons.Zap,
    getTitle: () => 'Pause / Resume Services',
    isUnlocked: () => true,
  },
  {
    titleKey: 'placement',
    category: 'Global Latency Optimization',
    icon: Icons.Globe,
    getTitle: (p) => (p === 'free' ? 'Smart Placement (auto, locked)' : 'Custom Smart Placement & Region Pinning'),
    isUnlocked: (p) => p !== 'free',
    lockedHint: 'Requires Lite or Pro',
  },
  {
    titleKey: 'analytics',
    category: 'Realtime Edge Telemetry',
    icon: Icons.Layers,
    getTitle: () => 'Cloudflare Analytics per Card',
    isUnlocked: (p) => p !== 'free',
    lockedHint: 'Requires Lite or Pro',
  },
  {
    titleKey: 'download',
    category: 'Source Script Export',
    icon: Icons.Download,
    getTitle: () => 'Download Worker Scripts',
    isUnlocked: (p) => p !== 'free',
    lockedHint: 'Requires Lite or Pro',
  },
  {
    titleKey: 'rate-limit',
    category: 'DDoS & Traffic Protection',
    icon: Icons.Shield,
    getTitle: (p) => (p === 'pro' ? 'Unlimited Edge Rate Limiting' : 'Edge Rate Limiting'),
    isUnlocked: (p) => p === 'pro',
    lockedHint: 'Requires Pro Plan',
  },
  {
    titleKey: 'ai',
    category: 'Autonomous Fleet Operations',
    icon: Icons.Crown,
    getTitle: () => 'AI Agent',
    isUnlocked: (p) => p === 'pro',
    lockedHint: 'Requires Pro Plan',
  },
];

const UPGRADE_PLANS: { key: PlanType; label: string; price: number; duration: string }[] = [
  { key: 'student', label: 'Lite', price: 49, duration: '30 days' },
  { key: 'student-annual', label: 'Lite (Annual)', price: 470, duration: '365 days' },
  { key: 'pro', label: 'Pro', price: 299, duration: '30 days' },
  { key: 'pro-annual', label: 'Pro (Annual)', price: 2870, duration: '365 days' },
];

const PRICE_MAP: Record<string, number> = {
  free: 0,
  trial: 0,
  student: 49,
  'student-annual': 470,
  pro: 299,
  'pro-annual': 2870,
};

const APPLE_EASE = [0.16, 1, 0.3, 1] as const;

interface ActivePlanViewProps {
  currentPlan: string;
  expiryDate: string | null;
  remainingTime: string;
  loading: boolean;
  polling: boolean;
  error: string;
  onUpgrade: (plan: PlanType) => void;
}

function EntitlementRing({ unlocked, total }: { unlocked: number; total: number }) {
  const size = 60;
  const stroke = 4.5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = total > 0 ? Math.min(1, Math.max(0, unlocked / total)) : 0;
  const targetOffset = circumference * (1 - ratio);
  const strokeColor = ratio >= 1 ? 'var(--green)' : 'var(--accent)';

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0 }}>
      <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--bg-3)"
            strokeWidth={stroke}
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: targetOffset }}
            transition={{ duration: 0.75, ease: APPLE_EASE }}
          />
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 12,
            fontWeight: 700,
            fontFamily: 'var(--mono)',
            fontVariantNumeric: 'tabular-nums',
            color: 'var(--text)',
          }}
        >
          {Math.round(ratio * 100)}%
        </div>
      </div>

      <div>
        <div
          style={{
            fontSize: 10.5,
            fontFamily: 'var(--mono)',
            color: 'var(--text-3)',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            fontWeight: 500,
          }}
        >
          Entitlements
        </div>
        <div
          style={{
            fontSize: 15,
            fontWeight: 600,
            color: 'var(--text)',
            marginTop: 2,
            fontVariantNumeric: 'tabular-nums',
            letterSpacing: '-0.01em',
          }}
        >
          {unlocked} / {total} Unlocked
        </div>
      </div>
    </div>
  );
}

interface EntitlementGroupProps {
  id: Exclude<FilterTab, 'all'>;
  title: string;
  subtitle: string;
  icon: (p: { size?: number; stroke?: string; strokeWidth?: number }) => React.ReactElement;
  iconColor: string;
  specs: FeatureSpec[];
  featureKey: PlanFeatureKey;
  minItemWidth: number;
}

function EntitlementGroup({ title, subtitle, icon: GroupIcon, iconColor, specs, featureKey, minItemWidth }: EntitlementGroupProps) {
  const unlockedCount = specs.filter((s) => s.isUnlocked(featureKey)).length;

  return (
    <motion.section
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.28, ease: APPLE_EASE }}
      style={{
        background: 'var(--bg-1)',
        border: '1px solid var(--line)',
        borderRadius: 'var(--radius-xl)',
        boxShadow: 'var(--shadow-sm)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          padding: '18px 22px',
          borderBottom: '1px solid var(--line)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 'var(--radius)',
              background: 'var(--bg-2)',
              border: '1px solid var(--line)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <GroupIcon size={17} stroke={iconColor} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)', letterSpacing: '-0.01em' }}>
              {title}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-3)', marginTop: 1 }}>
              {subtitle}
            </div>
          </div>
        </div>

        <span
          style={{
            fontSize: 11.5,
            fontFamily: 'var(--mono)',
            fontVariantNumeric: 'tabular-nums',
            color: unlockedCount === specs.length ? 'var(--green)' : 'var(--text-2)',
            background: unlockedCount === specs.length ? 'var(--green-dim)' : 'var(--bg-2)',
            border: unlockedCount === specs.length ? '1px solid rgba(52, 199, 89, 0.22)' : '1px solid var(--line)',
            padding: '4px 10px',
            borderRadius: 999,
            fontWeight: 500,
            flexShrink: 0,
          }}
        >
          {unlockedCount} / {specs.length} Unlocked
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${minItemWidth}px), 1fr))`,
          gap: 1,
          background: 'var(--line)',
        }}
      >
        {specs.map((item) => {
          const unlocked = item.isUnlocked(featureKey);
          const itemTitle = item.getTitle(featureKey);
          const IconComponent = item.icon;
          return (
            <div
              key={item.titleKey}
              style={{
                background: unlocked ? 'var(--bg-1)' : 'var(--bg-2)',
                padding: '15px 20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                minWidth: 0,
                opacity: unlocked ? 1 : 0.72,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-2)',
                    border: '1px solid var(--line)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {unlocked ? (
                    <IconComponent size={15} stroke="var(--text)" />
                  ) : (
                    <Icons.Lock size={14} stroke="var(--text-3)" />
                  )}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontSize: 13.5,
                      fontWeight: 500,
                      color: unlocked ? 'var(--text)' : 'var(--text-2)',
                      lineHeight: 1.35,
                    }}
                  >
                    {itemTitle}
                  </div>
                  <div
                    style={{
                      fontSize: 11.5,
                      color: unlocked ? 'var(--text-3)' : 'var(--orange)',
                      marginTop: 2,
                      lineHeight: 1.3,
                    }}
                  >
                    {unlocked ? item.category : item.lockedHint || 'Requires Upgrade'}
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 11.5,
                  fontWeight: 600,
                  color: unlocked ? 'var(--green)' : 'var(--orange)',
                  flexShrink: 0,
                }}
              >
                {unlocked ? (
                  <>
                    <Icons.Check size={13} stroke="var(--green)" strokeWidth={2.2} />
                    <span>Active</span>
                  </>
                ) : (
                  <>
                    <Icons.Lock size={12} stroke="var(--orange)" strokeWidth={2} />
                    <span>Locked</span>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </motion.section>
  );
}

export function ActivePlanView({
  currentPlan,
  expiryDate,
  remainingTime,
  loading,
  polling,
  error,
  onUpgrade,
}: ActivePlanViewProps) {
  const [activeTab, setActiveTab] = useState<FilterTab>('all');

  const isTrial = currentPlan === 'trial';
  const featureKey: PlanFeatureKey = isTrial
    ? 'pro'
    : currentPlan.includes('pro')
    ? 'pro'
    : currentPlan.includes('student')
    ? 'student'
    : 'pro';
  const planLabel = isTrial
    ? 'PRO TRIAL'
    : currentPlan.includes('pro')
    ? 'PRO'
    : currentPlan.includes('student')
    ? 'LITE'
    : 'PRO TRIAL';
  const currentPrice = PRICE_MAP[currentPlan] ?? 0;

  const unlockedLbCount = LB_FEATURE_SPECS.filter((s) => s.isUnlocked(featureKey)).length;
  const unlockedGwCount = GATEWAY_FEATURE_SPECS.filter((s) => s.isUnlocked(featureKey)).length;
  const unlockedUnifiedCount = UNIFIED_FEATURE_SPECS.filter((s) => s.isUnlocked(featureKey)).length;
  const totalUnlocked = unlockedLbCount + unlockedGwCount + unlockedUnifiedCount;
  const totalFeatures = LB_FEATURE_SPECS.length + GATEWAY_FEATURE_SPECS.length + UNIFIED_FEATURE_SPECS.length;

  const groups: EntitlementGroupProps[] = [
    {
      id: 'balancers',
      title: 'Load Balancers',
      subtitle: 'Traffic routing, origin probing & failover',
      icon: Icons.Server,
      iconColor: 'var(--accent)',
      specs: LB_FEATURE_SPECS,
      featureKey,
      minItemWidth: 240,
    },
    {
      id: 'gateways',
      title: 'API Gateways',
      subtitle: 'Reverse proxy, security policies, auth & caching',
      icon: Icons.Globe,
      iconColor: 'var(--violet)',
      specs: GATEWAY_FEATURE_SPECS,
      featureKey,
      minItemWidth: 280,
    },
    {
      id: 'unified',
      title: 'Unified Platform Capabilities',
      subtitle: 'Account-wide features shared across all load balancers & API gateways',
      icon: Icons.Zap,
      iconColor: 'var(--green)',
      specs: UNIFIED_FEATURE_SPECS,
      featureKey,
      minItemWidth: 280,
    },
  ];

  const tabs: { id: FilterTab; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: totalFeatures },
    { id: 'balancers', label: 'Load Balancers', count: LB_FEATURE_SPECS.length },
    { id: 'gateways', label: 'API Gateways', count: GATEWAY_FEATURE_SPECS.length },
    { id: 'unified', label: 'Unified Platform', count: UNIFIED_FEATURE_SPECS.length },
  ];

  const visibleGroups = activeTab === 'all' ? groups : groups.filter((g) => g.id === activeTab);

  return (
    <MotionConfig reducedMotion="user">
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 22 }}>
        {/* Subscription Status Hero */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: APPLE_EASE }}
          style={{
            background: 'var(--bg-1)',
            border: '1px solid var(--line)',
            borderRadius: 'var(--radius-xl)',
            boxShadow: 'var(--shadow), var(--specular-top)',
            padding: 'clamp(22px, 3.5vw, 32px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 24,
          }}
        >
          <div style={{ minWidth: 0, flex: '1 1 320px' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '4px 11px',
                borderRadius: 999,
                background: 'var(--green-dim)',
                border: '1px solid rgba(52, 199, 89, 0.24)',
                marginBottom: 14,
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: 'var(--green)',
                  display: 'inline-block',
                }}
              />
              <span
                style={{
                  fontSize: 11,
                  fontFamily: 'var(--mono)',
                  color: 'var(--green)',
                  fontWeight: 600,
                  letterSpacing: '0.07em',
                  textTransform: 'uppercase',
                }}
              >
                {planLabel} ACTIVE
              </span>
            </div>

            <h1
              style={{
                margin: 0,
                fontSize: 'clamp(22px, 3vw, 28px)',
                fontWeight: 700,
                color: 'var(--text)',
                letterSpacing: '-0.025em',
                lineHeight: 1.2,
              }}
            >
              Subscription Active
            </h1>

            <p style={{ color: 'var(--text-2)', margin: '10px 0 0', fontSize: 13.5, lineHeight: 1.6 }}>
              Active until <strong style={{ color: 'var(--text)', fontWeight: 600 }}>{expiryDate}</strong>
              {remainingTime && (
                <span
                  style={{
                    marginLeft: 8,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '2px 9px',
                    borderRadius: 999,
                    background: 'var(--green-dim)',
                    border: '1px solid rgba(52, 199, 89, 0.22)',
                    fontSize: 11.5,
                    fontFamily: 'var(--mono)',
                    color: 'var(--green)',
                    fontWeight: 600,
                    verticalAlign: 'middle',
                  }}
                >
                  <Icons.History size={11} stroke="var(--green)" /> {remainingTime}
                </span>
              )}{' '}
              — full tenure applies from any future upgrade, remaining days forfeited.
            </p>
          </div>

          <div
            style={{
              padding: '14px 20px',
              background: 'var(--bg-2)',
              border: '1px solid var(--line)',
              borderRadius: 'var(--radius-lg)',
              flexShrink: 0,
            }}
          >
            <EntitlementRing unlocked={totalUnlocked} total={totalFeatures} />
          </div>
        </motion.section>

        {/* Entitlements Header + Segmented Filter */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 14,
            }}
          >
            <div>
              <div
                style={{
                  fontSize: 11.5,
                  fontFamily: 'var(--mono)',
                  color: 'var(--text-3)',
                  letterSpacing: '0.07em',
                  textTransform: 'uppercase',
                  fontWeight: 600,
                }}
              >
                Active Plan Entitlements
              </div>
              <div style={{ fontSize: 13.5, color: 'var(--text-2)', marginTop: 3 }}>
                Configured quotas and capabilities across your infrastructure
              </div>
            </div>

            <span
              style={{
                fontSize: 11.5,
                fontFamily: 'var(--mono)',
                fontVariantNumeric: 'tabular-nums',
                padding: '5px 12px',
                borderRadius: 999,
                background: 'var(--bg-2)',
                border: '1px solid var(--line)',
                color: 'var(--text-2)',
              }}
            >
              {unlockedLbCount} Balancer · {unlockedGwCount} Gateway · {unlockedUnifiedCount} Unified Active
            </span>
          </div>

          {/* Apple-style Segmented Control */}
          <div
            role="tablist"
            aria-label="Filter entitlements by service"
            style={{
              display: 'inline-flex',
              flexWrap: 'wrap',
              gap: 4,
              padding: 4,
              background: 'var(--bg-2)',
              border: '1px solid var(--line)',
              borderRadius: 'var(--radius-lg)',
              alignSelf: 'flex-start',
              maxWidth: '100%',
            }}
          >
            {tabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    position: 'relative',
                    padding: '7px 14px',
                    borderRadius: 'calc(var(--radius-lg) - 4px)',
                    fontSize: 13,
                    fontWeight: selected ? 600 : 500,
                    color: selected ? 'var(--text)' : 'var(--text-2)',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    transition: 'color 150ms ease',
                  }}
                >
                  {selected && (
                    <motion.span
                      layoutId="active-plan-segment"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 'calc(var(--radius-lg) - 4px)',
                        background: 'var(--bg)',
                        border: '1px solid var(--line)',
                        boxShadow: 'var(--shadow-sm)',
                        zIndex: 0,
                      }}
                    />
                  )}
                  <span style={{ position: 'relative', zIndex: 1 }}>{tab.label}</span>
                  <span
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      fontSize: 11,
                      fontFamily: 'var(--mono)',
                      fontVariantNumeric: 'tabular-nums',
                      color: selected ? 'var(--text-2)' : 'var(--text-3)',
                    }}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Service Groups */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <AnimatePresence mode="popLayout" initial={false}>
              {visibleGroups.map((group) => (
                <EntitlementGroup key={group.id} {...group} />
              ))}
            </AnimatePresence>
          </div>
        </div>

        {/* Upgrade Your Plan Section */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.08, ease: APPLE_EASE }}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600, color: 'var(--text)', letterSpacing: '-0.015em' }}>
              Upgrade your plan
            </h2>
            <span style={{ fontSize: 12.5, color: 'var(--text-3)' }}>
              Pay only the difference between plans
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))',
              gap: 14,
            }}
          >
            {UPGRADE_PLANS.map((p) => {
              const isCurrent = p.key === currentPlan;
              const payable = p.price - currentPrice;
              const isUpgrade = payable > 0;

              return (
                <div
                  key={p.key}
                  style={{
                    padding: 20,
                    background: 'var(--bg-1)',
                    borderRadius: 'var(--radius-xl)',
                    border: isCurrent
                      ? '1.5px solid var(--green)'
                      : isUpgrade
                      ? '1px solid var(--line-2)'
                      : '1px solid var(--line)',
                    boxShadow: isCurrent ? 'var(--shadow)' : 'var(--shadow-sm)',
                    opacity: !isCurrent && !isUpgrade ? 0.65 : 1,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 16,
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
                      <span
                        style={{
                          fontSize: 11,
                          fontFamily: 'var(--mono)',
                          color: isCurrent ? 'var(--green)' : 'var(--text-3)',
                          textTransform: 'uppercase',
                          letterSpacing: '0.06em',
                          fontWeight: 600,
                        }}
                      >
                        {p.label}
                      </span>
                      {isCurrent && (
                        <span
                          style={{
                            fontSize: 10,
                            fontFamily: 'var(--mono)',
                            padding: '2px 7px',
                            borderRadius: 999,
                            background: 'var(--green-dim)',
                            border: '1px solid rgba(52, 199, 89, 0.25)',
                            color: 'var(--green)',
                            fontWeight: 700,
                          }}
                        >
                          CURRENT
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: 28,
                        fontWeight: 700,
                        color: 'var(--text)',
                        letterSpacing: '-0.025em',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      ₹{p.price.toLocaleString('en-IN')}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-3)', marginTop: 2 }}>{p.duration}</div>
                  </div>

                  <div>
                    {isCurrent ? (
                      <button
                        type="button"
                        disabled
                        style={{
                          width: '100%',
                          padding: '10px 12px',
                          fontSize: 12.5,
                          fontWeight: 600,
                          borderRadius: 'var(--radius)',
                          border: '1px solid rgba(52, 199, 89, 0.3)',
                          background: 'var(--green-dim)',
                          color: 'var(--green)',
                          cursor: 'not-allowed',
                        }}
                      >
                        Current active plan
                      </button>
                    ) : isUpgrade ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div style={{ fontSize: 11.5, color: 'var(--green)', fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>
                          Pay ₹{payable} <span style={{ color: 'var(--text-3)' }}>(Save ₹{currentPrice})</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onUpgrade(p.key)}
                          disabled={loading || polling}
                          style={{
                            width: '100%',
                            padding: '10px 12px',
                            fontSize: 13,
                            fontWeight: 600,
                            borderRadius: 'var(--radius)',
                            border: 'none',
                            background: 'var(--accent)',
                            color: '#ffffff',
                            cursor: loading || polling ? 'not-allowed' : 'pointer',
                            opacity: loading || polling ? 0.65 : 1,
                            transition: 'filter 150ms ease, transform 120ms ease',
                          }}
                        >
                          Upgrade — Pay ₹{payable}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled
                        style={{
                          width: '100%',
                          padding: '10px 12px',
                          fontSize: 12,
                          fontWeight: 500,
                          borderRadius: 'var(--radius)',
                          border: '1px solid var(--line)',
                          background: 'var(--bg-2)',
                          color: 'var(--text-3)',
                          cursor: 'not-allowed',
                        }}
                      >
                        Downgrade not available
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div
            style={{
              padding: '14px 18px',
              background: 'var(--bg-2)',
              border: '1px solid var(--line)',
              borderRadius: 'var(--radius-lg)',
              fontSize: 12.5,
              color: 'var(--text-3)',
              lineHeight: 1.6,
            }}
          >
            Upgrade pays <strong style={{ color: 'var(--text)', fontWeight: 600 }}>difference only</strong> and gives full tenure from now. No accumulation — remaining days of current plan are forfeited. Annual → monthly downgrade is not allowed.
          </div>
        </motion.section>

        {error && (
          <div
            style={{
              padding: '12px 16px',
              background: 'rgba(255, 59, 48, 0.1)',
              border: '1px solid var(--red)',
              borderRadius: 'var(--radius-lg)',
              color: 'var(--red)',
              fontSize: 13,
            }}
          >
            {error}
          </div>
        )}

        {polling && (
          <div style={{ textAlign: 'center', padding: 14, color: 'var(--orange)', fontSize: 14, fontWeight: 500 }}>
            Verifying payment with Cashfree, please wait...
          </div>
        )}
      </div>
    </MotionConfig>
  );
}
