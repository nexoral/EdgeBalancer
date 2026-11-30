'use client';

import React from 'react';
import { Icons } from '@/components/shared/Icons';

export interface BuilderStepItem {
  n: number;
  label: string;
}

export interface BuilderSpecRow {
  label: string;
  value: React.ReactNode;
  accent?: boolean;
}

interface BuilderRailProps {
  backLabel: string;
  onBack: () => void;
  eyebrow: string;
  title: string;
  subtitle: string;
  steps: BuilderStepItem[];
  activeStep: number;
  onStepClick: (n: number) => void;
  specTitle?: string;
  specRows: BuilderSpecRow[];
}

export function BuilderRail({
  backLabel,
  onBack,
  eyebrow,
  title,
  subtitle,
  steps,
  activeStep,
  onStepClick,
  specTitle = 'Deployment Spec',
  specRows,
}: BuilderRailProps) {
  return (
    <aside
      className="hide-md"
      style={{
        width: 280,
        borderRight: '1px solid var(--line)',
        padding: '24px 20px',
        position: 'sticky',
        top: 0,
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        gap: 22,
        background: 'var(--bg-1)',
        overflowY: 'auto',
        flexShrink: 0,
      }}
    >
      <button
        type="button"
        onClick={onBack}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 7,
          fontSize: 12,
          fontWeight: 500,
          color: 'var(--text-3)',
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          padding: 0,
        }}
      >
        <Icons.Arrow size={13} style={{ transform: 'rotate(180deg)' }} />
        <span>{backLabel}</span>
      </button>

      <div>
        <span
          className="mono"
          style={{
            display: 'inline-block',
            fontSize: 10,
            fontWeight: 600,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            padding: '3px 8px',
            borderRadius: 999,
            background: 'var(--accent-dim)',
            color: 'var(--accent)',
            border: '1px solid rgba(0, 113, 227, 0.25)',
            marginBottom: 10,
          }}
        >
          {eyebrow}
        </span>
        <h2 style={{ margin: 0, fontSize: 19, letterSpacing: '-0.02em', fontWeight: 600, color: 'var(--text)' }}>
          {title}
        </h2>
        <p style={{ margin: '6px 0 0', color: 'var(--text-3)', fontSize: 12.5, lineHeight: 1.55 }}>
          {subtitle}
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {steps.map((s) => {
          const active = activeStep === s.n;
          const done = activeStep > s.n;
          return (
            <button
              key={s.n}
              type="button"
              onClick={() => onStepClick(s.n)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '9px 10px',
                width: '100%',
                textAlign: 'left',
                borderRadius: 'var(--radius)',
                background: active ? 'var(--bg-2)' : 'transparent',
                border: `1px solid ${active ? 'var(--line-2)' : 'transparent'}`,
                color: active ? 'var(--text)' : done ? 'var(--text-2)' : 'var(--text-3)',
                fontSize: 13,
                fontWeight: active ? 600 : 400,
                cursor: 'pointer',
                transition: 'background 0.15s ease, border-color 0.15s ease',
              }}
            >
              <span
                className="mono"
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: '50%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 11,
                  fontWeight: 600,
                  flexShrink: 0,
                  background: done ? 'var(--green)' : active ? 'var(--accent)' : 'var(--bg-2)',
                  color: done || active ? '#fff' : 'var(--text-3)',
                  border: done || active ? 'none' : '1px solid var(--line-2)',
                }}
              >
                {done ? <Icons.Check size={12} strokeWidth={2.5} /> : s.n}
              </span>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.label}</span>
            </button>
          );
        })}
      </div>

      <div style={{ flex: 1 }} />

      <div
        className="feature-card"
        style={{
          padding: 14,
          background: 'var(--bg)',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div className="kicker" style={{ fontSize: 10 }}>{specTitle}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {specRows.map((row) => (
            <div
              key={row.label}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                fontSize: 11.5,
              }}
            >
              <span style={{ color: 'var(--text-3)', flexShrink: 0 }}>{row.label}</span>
              <span
                className="mono"
                style={{
                  color: row.accent ? 'var(--accent)' : 'var(--text-2)',
                  fontWeight: row.accent ? 600 : 500,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  textAlign: 'right',
                }}
              >
                {row.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}

interface BuilderCardProps {
  n: number;
  title: string;
  subtitle: string;
  badge?: { label: string; tone?: 'accent' | 'green' | 'orange' | 'neutral' };
  children: React.ReactNode;
}

export function BuilderCard({ n, title, subtitle, badge, children }: BuilderCardProps) {
  const toneColors: Record<string, { bg: string; color: string; border: string }> = {
    accent: { bg: 'var(--accent-dim)', color: 'var(--accent)', border: 'rgba(0, 113, 227, 0.25)' },
    green: { bg: 'rgba(52, 199, 89, 0.12)', color: 'var(--green)', border: 'rgba(52, 199, 89, 0.28)' },
    orange: { bg: 'rgba(255, 149, 0, 0.12)', color: 'var(--orange)', border: 'rgba(255, 149, 0, 0.28)' },
    neutral: { bg: 'var(--bg-2)', color: 'var(--text-3)', border: 'var(--line)' },
  };
  const badgeStyle = badge ? toneColors[badge.tone ?? 'neutral'] : null;

  return (
    <section
      className="feature-card"
      style={{
        padding: 'clamp(18px, 3vw, 24px)',
        background: 'var(--bg-1)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 14, minWidth: 0, flex: 1 }}>
          <div
            className="mono"
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              background: 'var(--accent-dim)',
              color: 'var(--accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 12,
              fontWeight: 600,
              border: '1px solid rgba(0, 113, 227, 0.28)',
              flexShrink: 0,
            }}
          >
            {n}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h3 style={{ margin: 0, fontSize: 'clamp(14.5px, 2.5vw, 16px)', letterSpacing: '-0.015em', fontWeight: 600, color: 'var(--text)' }}>
              {title}
            </h3>
            <div style={{ color: 'var(--text-3)', fontSize: 12.5, marginTop: 3, lineHeight: 1.5 }}>{subtitle}</div>
          </div>
        </div>

        {badge && badgeStyle && (
          <span
            className="mono"
            style={{
              fontSize: 10,
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              padding: '3px 8px',
              borderRadius: 999,
              background: badgeStyle.bg,
              color: badgeStyle.color,
              border: `1px solid ${badgeStyle.border}`,
              flexShrink: 0,
            }}
          >
            {badge.label}
          </span>
        )}
      </div>

      <div>{children}</div>
    </section>
  );
}

interface BuilderTabItem {
  id: string;
  label: string;
  count?: number;
}

export function BuilderTabs({
  tabs,
  active,
  onChange,
}: {
  tabs: BuilderTabItem[];
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className="btn btn-sm"
            style={{
              background: isActive ? 'var(--accent)' : 'var(--bg-2)',
              color: isActive ? '#fff' : 'var(--text-2)',
              border: `1px solid ${isActive ? 'var(--accent)' : 'var(--line)'}`,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && tab.count > 0 && (
              <span
                className="mono"
                style={{
                  fontSize: 10,
                  padding: '1px 5px',
                  borderRadius: 999,
                  background: isActive ? 'rgba(255,255,255,0.22)' : 'var(--bg)',
                  color: isActive ? '#fff' : 'var(--text-3)',
                }}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface BuilderStickyBarProps {
  readyLabel: string;
  isReady: boolean;
  onCancel: () => void;
  submitLabel: string;
  submittingLabel: string;
  submitting: boolean;
  canSubmit: boolean;
  onSubmit: () => void;
}

export function BuilderStickyBar({
  readyLabel,
  isReady,
  onCancel,
  submitLabel,
  submittingLabel,
  submitting,
  canSubmit,
  onSubmit,
}: BuilderStickyBarProps) {
  return (
    <div
      className="deploy-bar"
      style={{
        position: 'sticky',
        bottom: 0,
        zIndex: 20,
        borderTop: '1px solid var(--line)',
        background: 'var(--bg)',
        padding: '12px clamp(16px, 4vw, 32px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        flexWrap: 'wrap',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--text-2)' }}>
        <span
          style={{
            width: 7,
            height: 7,
            borderRadius: '50%',
            background: isReady ? 'var(--green)' : 'var(--orange)',
            flexShrink: 0,
          }}
        />
        <span>{readyLabel}</span>
      </div>

      <div className="deploy-actions" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onSubmit}
          disabled={!canSubmit || submitting}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, paddingInline: 16 }}
        >
          <Icons.Zap size={13} />
          <span>{submitting ? submittingLabel : submitLabel}</span>
        </button>
      </div>
    </div>
  );
}
