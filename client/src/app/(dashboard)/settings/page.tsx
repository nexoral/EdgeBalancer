'use client';

import { useState, useEffect } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';
import { Topbar } from '@/components/dashboard/Sidebar';
import { DashboardContentSkeleton } from '@/components/dashboard/DashboardSkeleton';
import { Icons } from '@/components/shared/Icons';
import { OtpInput } from '@/components/auth/OtpInput';
import { GoogleG, GithubMark } from '@/components/auth/AuthLayout';
import toast from 'react-hot-toast';
import { permissionSummary } from '@/lib/cloudflarePermissions';
import { ConfirmModal } from '@/components/ui/Modal';
import { isPasskeySupported, registerPasskey } from '@/lib/passkey';
import type { Credential, SecondFactorMethod } from '@/types/api';

const CF_ORANGE = '#F48120';
const CF_ORANGE_DIM = 'rgba(244, 129, 32, 0.10)';
const CF_ORANGE_BORDER = 'rgba(244, 129, 32, 0.28)';

export default function SettingsPage() {
  const router = useRouter();
  const { user, loading: authLoading, refreshUser, logout } = useAuth();

  // Wait for the auth check to finish — redirecting on the initial null makes /settings
  // impossible to open directly.
  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const error = params.get('error');
    if (error === 'account_linked') {
      toast.error('That Cloudflare account is already linked to another EdgeBalancer account.');
      window.history.replaceState(null, '', window.location.pathname);
    } else if (error === 'oauth_failed') {
      toast.error('Could not complete the Cloudflare connection. Please try again.');
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  if (authLoading || !user) {
    return (
      <div style={{ padding: 'clamp(1rem, 4vw, 2rem)' }}>
        <DashboardContentSkeleton variant="cards" />
      </div>
    );
  }

  const cfReady = !!user.hasCloudflareCredentials;
  const isOAuth = !!user.cloudflareOAuthConnected;
  const totpCount = user.totpDevices?.length ?? 0;
  const passkeyCount = user.passkeys?.length ?? 0;
  const total2fa = totpCount + passkeyCount;
  const planName = user.plan === 'trial'
    ? 'Pro Trial'
    : user.plan === 'pro-annual'
      ? 'Pro Annual'
      : user.plan === 'pro' || user.isPro
        ? 'Pro'
        : user.plan === 'student-annual'
          ? 'Lite Annual'
          : user.plan === 'student'
            ? 'Lite'
            : 'Free';
  const planExpiryFormatted = user.planExpiresAt
    ? new Date(user.planExpiresAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
    : null;
  const preferredLabel = user.preferredSecondFactor === 'passkey'
    ? 'Preferred: Passkey'
    : user.preferredSecondFactor === 'totp'
      ? 'Preferred: TOTP'
      : 'Ask at sign-in';

  return (
    <MotionConfig reducedMotion="user">
      <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', height: '100%' }}>
            <Topbar
              crumbs={['Control Plane', 'Settings']}
              title="Settings"
              subtitle="Manage your Cloudflare integration and account security"
            />

            <div
              className="no-scrollbar"
              style={{
                padding: 'clamp(16px, 3.5vw, 32px)',
                overflowY: 'auto',
                flex: 1,
                minHeight: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: 'clamp(16px, 2.5vw, 24px)',
              }}
            >
              {/* Status & Account Summary Strip */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))',
                  gap: 12,
                }}
              >
                <div className="feature-card" style={{ padding: '14px 16px' }}>
                  <div className="kicker" style={{ fontSize: 10, marginBottom: 6 }}>SIGN-IN PROVIDER</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {user.authProvider === 'github' ? (
                      <GithubMark />
                    ) : user.authProvider === 'google' ? (
                      <GoogleG />
                    ) : (
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          background: 'var(--accent)',
                          flexShrink: 0,
                        }}
                      />
                    )}
                    <span
                      style={{
                        fontSize: 13,
                        fontWeight: 600,
                        color:
                          user.authProvider === 'google'
                            ? '#4285F4'
                            : user.authProvider === 'github'
                              ? 'var(--text)'
                              : 'var(--text-3)',
                      }}
                    >
                      {user.authProvider === 'github'
                        ? 'Signed in via GitHub'
                        : user.authProvider === 'google'
                          ? 'Signed in via Google'
                          : 'Re-login to show provider'}
                    </span>
                  </div>
                  {(user.dpdpConsentVersion || user.dpdpConsentAt) && (
                    <div className="mono" style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 4 }}>
                      DPDP {user.dpdpConsentVersion || 'accepted'}
                      {user.dpdpConsentAt
                        ? ` · ${new Date(user.dpdpConsentAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}`
                        : ''}
                    </div>
                  )}
                </div>

                <div className="feature-card" style={{ padding: '14px 16px' }}>
                  <div className="kicker" style={{ fontSize: 10, marginBottom: 6 }}>TWO-FACTOR SECURITY</div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 600, color: total2fa > 0 ? 'var(--green)' : 'var(--orange)' }}>
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          background: total2fa > 0 ? 'var(--green)' : 'var(--orange)',
                          boxShadow: total2fa > 0 ? '0 0 8px var(--green)' : undefined,
                        }}
                      />
                      {total2fa > 0 ? 'Protected' : 'Not Enabled'}
                    </span>
                    <span className="mono" style={{ fontSize: 11, color: 'var(--text-3)' }}>
                      {totpCount} TOTP · {passkeyCount} Passkey
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 4 }}>
                    {total2fa > 0 ? preferredLabel : 'Add TOTP or Passkey below'}
                  </div>
                </div>

                <div className="feature-card" style={{ padding: '14px 16px' }}>
                  <div className="kicker" style={{ fontSize: 10, marginBottom: 6 }}>ACCOUNT & PLAN</div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minWidth: 0 }}>
                    <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {user.email}
                    </span>
                    <Link href="/pro" style={{ flexShrink: 0 }}>
                      <span
                        className="mono"
                        style={{
                          fontSize: 10.5,
                          fontWeight: 600,
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: user.isPro ? 'var(--accent-dim)' : 'var(--bg-2)',
                          color: user.isPro ? 'var(--accent)' : 'var(--text-2)',
                          border: '1px solid var(--line)',
                          textTransform: 'capitalize',
                        }}
                      >
                        {planName}
                      </span>
                    </Link>
                  </div>
                  <div className="mono" style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    @{user.username}{planExpiryFormatted ? ` · Renews ${planExpiryFormatted}` : ''}
                  </div>
                </div>
              </motion.div>

              {/* Main Settings Grid */}
              <div className="settings-grid">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                  <PhoneNumberSection user={user} refreshUser={refreshUser} />
                  <CloudflareTab user={user} refreshUser={refreshUser} />
                </div>
                <TwoFactorSection user={user} refreshUser={refreshUser} />
              </div>
            </div>
          </main>
    </MotionConfig>
  );
}

function PhoneNumberSection({ user, refreshUser }: { user: { phoneNumber?: string | null }; refreshUser: () => Promise<void> }) {
  const savedPhone = user?.phoneNumber?.trim() || '';
  const [editing, setEditing] = useState(false);
  const [phoneInput, setPhoneInput] = useState(savedPhone);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!editing) {
      setPhoneInput(savedPhone);
    }
  }, [savedPhone, editing]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = phoneInput.trim();
    if (!/^[6-9]\d{9}$/.test(trimmed) && !/^\+\d{10,15}$/.test(trimmed)) {
      setError('Enter a valid 10-digit Indian mobile number or E.164 format (e.g. +919876543210).');
      return;
    }

    setError('');
    setSaving(true);
    try {
      await api.updatePhoneNumber(trimmed);
      await refreshUser();
      setEditing(false);
      toast.success('Phone number updated');
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to update phone number';
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="feature-card" style={{ padding: '16px 20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 200 }}>
          <div className="kicker" style={{ fontSize: 10, marginBottom: 4 }}>CONTACT & BILLING</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>Phone Number</span>
            <span
              className="mono"
              style={{
                fontSize: 13,
                color: savedPhone ? 'var(--text)' : 'var(--text-3)',
                padding: '2px 8px',
                borderRadius: 6,
                background: 'var(--bg-2)',
                border: '1px solid var(--line)',
              }}
            >
              {savedPhone || 'Not set'}
            </span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 4 }}>
            Used for Cashfree INR checkout and payment receipts.
          </div>
        </div>

        {!editing && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setPhoneInput(savedPhone);
              setError('');
              setEditing(true);
            }}
          >
            {savedPhone ? 'Change' : 'Set Phone Number'}
          </button>
        )}
      </div>

      <AnimatePresence>
        {editing && (
          <motion.form
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            style={{ overflow: 'hidden' }}
            onSubmit={handleSave}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', paddingTop: 14 }}>
              <input
                type="tel"
                className="input mono"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="9876543210 or +919876543210"
                maxLength={15}
                disabled={saving}
                autoFocus
                style={{ flex: '1 1 160px', minWidth: 0 }}
              />
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={saving}
                onClick={() => {
                  setEditing(false);
                  setError('');
                  setPhoneInput(savedPhone);
                }}
              >
                Cancel
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {error && (
        <div style={{ fontSize: 12, color: 'var(--red)', marginTop: 10 }}>{error}</div>
      )}
    </div>
  );
}

function TwoFactorSection({ user, refreshUser }: any) {
  const setPreference = async (method: SecondFactorMethod | null) => {
    try {
      await api.setSecondFactorPreference({ method });
      await refreshUser();
    } catch (error: any) {
      toast.error(error.message || 'Could not save preference');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
      style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
    >
      <div className="feature-card" style={{ padding: 'clamp(16px, 2.5vw, 22px)', background: 'var(--bg-1)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              background: 'var(--accent-dim)',
              border: '1px solid var(--line)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Icons.Shield size={15} style={{ color: 'var(--accent)' }} />
          </div>
          <div>
            <div className="kicker" style={{ fontSize: 10 }}>ACCOUNT SECURITY</div>
            <h2 style={{ fontSize: 18, margin: 0, letterSpacing: '-0.02em', fontWeight: 600 }}>
              Two-Factor Authentication
            </h2>
          </div>
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-3)', margin: '6px 0 0', lineHeight: 1.55 }}>
          Add a second verification step after sign-in. Enroll a spare device or generate one-time backup codes to avoid getting locked out.
        </p>
      </div>

      <div className="settings-cards">
        <TotpCard user={user} refreshUser={refreshUser} onPrefer={setPreference} />
        <PasskeyCard user={user} refreshUser={refreshUser} onPrefer={setPreference} />
      </div>

      <BackupCodesCard user={user} refreshUser={refreshUser} />

      {/* Security & Session Guarantees */}
      <div
        className="feature-card"
        style={{
          padding: '14px 16px',
          background: 'var(--bg-1)',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '10px 18px',
          fontSize: 12,
          color: 'var(--text-3)',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Icons.Lock size={13} style={{ color: 'var(--accent)' }} />
          90s single-use TOTP replay lock
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Icons.Shield size={13} style={{ color: 'var(--green)' }} />
          httpOnly 24h session cookies
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Icons.Key size={13} style={{ color: 'var(--text-2)' }} />
          One-time scrypt-hashed backup codes
        </span>
      </div>
    </motion.div>
  );
}

function PreferToggle({ method, preferred, onPrefer, disabled }: {
  method: SecondFactorMethod;
  preferred: SecondFactorMethod | null;
  onPrefer: (method: SecondFactorMethod | null) => void;
  disabled?: boolean;
}) {
  const checked = preferred === method;

  return (
    <label style={{
      display: 'flex', alignItems: 'center', gap: 10, cursor: disabled ? 'not-allowed' : 'pointer',
      padding: '10px 12px', borderRadius: 'var(--radius)',
      border: `1px solid ${checked ? 'var(--accent)' : 'var(--line)'}`,
      background: checked ? 'var(--accent-dim)' : 'var(--bg-2)',
      transition: 'border-color 140ms, background 140ms',
      opacity: disabled ? 0.5 : 1,
    }}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={() => onPrefer(checked ? null : method)}
        style={{ accentColor: 'var(--accent)', width: 15, height: 15 }}
      />
      <span style={{ fontSize: 13, fontWeight: checked ? 500 : 400, color: checked ? 'var(--text)' : 'var(--text-2)' }}>
        Prefer this at sign-in
      </span>
    </label>
  );
}

function CredentialRow({ credential, active, disabled, onRemove }: {
  credential: Credential;
  active?: boolean;
  disabled?: boolean;
  onRemove: () => void;
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      style={{
        padding: '12px 14px',
        background: 'var(--bg-2)',
        border: `1px solid ${active ? 'var(--accent)' : 'var(--line)'}`,
        borderRadius: 'var(--radius)',
        display: 'flex',
        gap: 12,
        alignItems: 'center',
        transition: 'border-color 140ms',
      }}
    >
      <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--green)', boxShadow: '0 0 8px var(--green)', flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="mono" style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {credential.name}
        </div>
        <div className="hint">Added {new Date(credential.createdAt).toLocaleDateString()}</div>
      </div>
      <motion.button
        whileTap={{ scale: 0.94 }}
        type="button"
        className="btn btn-ghost btn-sm"
        disabled={disabled}
        aria-label={`Remove ${credential.name}`}
        onClick={onRemove}
      >
        <Icons.Trash size={14} />
      </motion.button>
    </motion.div>
  );
}

function NameStep({ label, placeholder, busy, onSave, onSkip }: {
  label: string;
  placeholder: string;
  busy: boolean;
  onSave: (name: string) => void;
  onSkip: () => void;
}) {
  const [value, setValue] = useState('');

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
    >
      <div style={{
        padding: '12px 14px', background: 'var(--green-dim)',
        border: '1px solid rgba(52, 199, 89, 0.3)', borderRadius: 'var(--radius)',
        display: 'flex', gap: 10, alignItems: 'center',
      }}>
        <Icons.Check size={15} stroke="var(--green)" />
        <div style={{ fontSize: 13, color: 'var(--text)' }}>{label}</div>
      </div>

      <div className="field">
        <label className="field-label">Give it a name <span className="hint">(optional)</span></label>
        <input
          type="text"
          className="input"
          maxLength={30}
          placeholder={placeholder}
          value={value}
          disabled={busy}
          autoFocus
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && value.trim()) onSave(value.trim()); }}
        />
        <div className="hint">Leave it blank and we will name it for you.</div>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button className="btn btn-primary btn-sm" disabled={busy || !value.trim()} onClick={() => onSave(value.trim())}>
          <Icons.Check size={14} /> Save name
        </button>
        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={onSkip}>Skip</button>
      </div>
    </motion.div>
  );
}

function TotpCard({ user, refreshUser, onPrefer }: any) {
  const devices: Credential[] = user?.totpDevices || [];
  const [mode, setMode] = useState<'idle' | 'enrolling' | 'naming' | 'removing'>('idle');
  const [enrolment, setEnrolment] = useState<{ deviceId: string; name: string; secret: string; qrDataUrl: string } | null>(null);
  const [removeTarget, setRemoveTarget] = useState<Credential | null>(null);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState(false);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setMode('idle');
    setEnrolment(null);
    setRemoveTarget(null);
    setCode('');
    setCodeError(false);
  };

  const startEnrolment = async () => {
    setBusy(true);
    try {
      const response = await api.setupTotp({});
      setEnrolment(response.data);
      setMode('enrolling');
      setCode('');
      setCodeError(false);
    } catch (error: any) {
      toast.error(error.message || 'Could not start setup');
    } finally {
      setBusy(false);
    }
  };

  const submitCode = async (value: string) => {
    setBusy(true);
    setCodeError(false);
    try {
      if (mode === 'enrolling' && enrolment) {
        await api.confirmTotp({ deviceId: enrolment.deviceId, code: value });
        await refreshUser();
        // The code expires in 30s, so it is spent immediately and the name is asked for after.
        setMode('naming');
        setCode('');
        return;
      }

      if (mode === 'removing' && removeTarget) {
        await api.removeTotp({ deviceId: removeTarget.id, code: value });
        toast.success('Authenticator app removed');
      }
      await refreshUser();
      reset();
    } catch (error: any) {
      toast.error(error.message || 'That code is not valid');
      setCodeError(true);
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  const saveName = async (value: string) => {
    setBusy(true);
    try {
      await api.renameCredential({ kind: 'totp', id: enrolment!.deviceId, name: value });
      await refreshUser();
    } catch (error: any) {
      toast.error(error.message || 'Could not save the name');
    } finally {
      setBusy(false);
      reset();
    }
  };

  const codePrompt = mode === 'enrolling'
    ? 'Enter the 6-digit code your app is showing to finish setup.'
    : devices.length > 1
      ? 'Enter a code from any of your authenticator apps (including this one) to remove it.'
      : 'This is your last authenticator app — removing it turns two-factor authentication off.';

  return (
    <div className="feature-card" style={{ padding: 'clamp(18px, 2.5vw, 24px)', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 30, height: 30, borderRadius: 8,
            background: 'var(--bg-2)', border: '1px solid var(--line)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            <Icons.Shield size={14} style={{ color: 'var(--accent)' }} />
          </div>
          <div>
            <h3 style={{ fontSize: 16, margin: 0, fontWeight: 600, letterSpacing: '-0.015em' }}>Authenticator App (TOTP)</h3>
            <div style={{ fontSize: 12, color: 'var(--text-3)' }}>Offline 6-digit verification codes</div>
          </div>
        </div>
        <span
          className="mono"
          style={{
            fontSize: 10.5,
            fontWeight: 600,
            padding: '2px 8px',
            borderRadius: 999,
            background: devices.length > 0 ? 'var(--green-dim)' : 'var(--bg-2)',
            color: devices.length > 0 ? 'var(--green)' : 'var(--text-3)',
            border: '1px solid var(--line)',
            flexShrink: 0,
          }}
        >
          {devices.length > 0 ? `${devices.length} active` : 'Off'}
        </span>
      </div>

      {devices.length > 0 && (
        <PreferToggle method="totp" preferred={user?.preferredSecondFactor ?? null} onPrefer={onPrefer} disabled={busy} />
      )}

      <AnimatePresence mode="wait">
        {mode === 'naming' ? (
          <NameStep
            key="totp-naming"
            label="Authenticator app verified and enabled."
            placeholder="e.g. iPhone, Authy, 1Password"
            busy={busy}
            onSave={saveName}
            onSkip={reset}
          />
        ) : mode === 'enrolling' && enrolment ? (
          <motion.div
            key="totp-enrolling"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
          >
            <div className="kicker" style={{ fontSize: 10 }}>
              Setting up <span style={{ color: 'var(--accent)' }}>{enrolment.name}</span>
            </div>

            <div style={{
              display: 'flex', justifyContent: 'center', padding: 14,
              background: '#fff', borderRadius: 'var(--radius-lg)', alignSelf: 'center',
              border: '1px solid var(--line)',
            }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={enrolment.qrDataUrl} alt="Scan this QR code with your authenticator app" width={180} height={180} />
            </div>

            <div style={{ padding: '12px 14px', background: 'var(--bg-2)', border: '1px solid var(--line)', borderRadius: 'var(--radius)' }}>
              <div className="kicker" style={{ fontSize: 10, marginBottom: 6 }}>Or enter this key manually</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'space-between' }}>
                <span className="mono" style={{ fontSize: 12.5, color: 'var(--text)', wordBreak: 'break-all' }}>
                  {enrolment.secret.replace(/(.{4})/g, '$1 ').trim()}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    navigator.clipboard.writeText(enrolment.secret);
                    toast.success('Key copied');
                  }}
                >
                  <Icons.Copy size={13} />
                </button>
              </div>
            </div>

            <div>
              <div className="field-label" style={{ marginBottom: 10 }}>{codePrompt}</div>
              <OtpInput
                value={code}
                onChange={(value) => { setCode(value); if (codeError) setCodeError(false); }}
                onComplete={submitCode}
                error={codeError}
                disabled={busy}
              />
            </div>

            <button type="button" className="btn btn-ghost btn-sm" onClick={reset} disabled={busy} style={{ alignSelf: 'flex-start' }}>
              Cancel
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="totp-list"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            {devices.length === 0 ? (
              <div style={{
                padding: '12px 14px', background: 'var(--bg-2)',
                border: '1px solid var(--line)', borderRadius: 'var(--radius)',
                display: 'flex', gap: 10, alignItems: 'center',
              }}>
                <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--text-3)' }} />
                <div style={{ fontSize: 13, color: 'var(--text-3)' }}>No authenticator app enrolled</div>
              </div>
            ) : (
              devices.map((device) => (
                <div key={device.id}>
                  <CredentialRow
                    credential={device}
                    active={removeTarget?.id === device.id}
                    disabled={busy}
                    onRemove={() => {
                      if (removeTarget?.id === device.id) {
                        reset();
                        return;
                      }
                      setMode('removing');
                      setRemoveTarget(device);
                      setCode('');
                      setCodeError(false);
                    }}
                  />

                  <AnimatePresence>
                    {mode === 'removing' && removeTarget?.id === device.id && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        style={{ overflow: 'hidden' }}
                      >
                        <div style={{ paddingTop: 12 }}>
                          <div className="hint" style={{ marginBottom: 10, color: devices.length > 1 ? 'var(--text-3)' : 'var(--red)' }}>
                            {codePrompt}
                          </div>
                          <OtpInput
                            value={code}
                            onChange={(value) => { setCode(value); if (codeError) setCodeError(false); }}
                            onComplete={submitCode}
                            error={codeError}
                            disabled={busy}
                          />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))
            )}

            {devices.length === 1 && (
              <div className="hint" style={{ color: 'var(--accent)' }}>
                Add a second app — with only one enrolled, losing that device locks you out.
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, alignItems: 'center', paddingTop: 4, flexWrap: 'wrap' }}>
              <motion.button
                whileTap={{ scale: 0.97 }}
                className="btn btn-primary btn-sm"
                onClick={startEnrolment}
                disabled={busy}
              >
                <Icons.Plus size={14} /> Add authenticator app
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PasskeyCard({ user, refreshUser, onPrefer }: any) {
  const passkeys: Credential[] = user?.passkeys || [];
  const [busy, setBusy] = useState(false);
  const [namingId, setNamingId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<Credential | null>(null);
  const supported = isPasskeySupported();

  const add = async () => {
    setBusy(true);
    try {
      const response = await registerPasskey();
      await refreshUser();
      // Named afterwards, so the authenticator prompt is the first thing the user sees.
      setNamingId(response.data.passkeyId);
    } catch (error: any) {
      toast.error(error.message || 'Could not add passkey');
    } finally {
      setBusy(false);
    }
  };

  const saveName = async (value: string) => {
    setBusy(true);
    try {
      await api.renameCredential({ kind: 'passkey', id: namingId!, name: value });
      await refreshUser();
    } catch (error: any) {
      toast.error(error.message || 'Could not save the name');
    } finally {
      setBusy(false);
      setNamingId(null);
    }
  };

  const remove = async () => {
    if (!removeTarget) return;
    setBusy(true);
    try {
      await api.removePasskey({ passkeyId: removeTarget.id });
      toast.success('Passkey removed');
      await refreshUser();
      setRemoveTarget(null);
    } catch (error: any) {
      toast.error(error.message || 'Could not remove passkey');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="feature-card" style={{ padding: 'clamp(18px, 2.5vw, 24px)', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 30, height: 30, borderRadius: 8,
            background: 'var(--bg-2)', border: '1px solid var(--line)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            <Icons.Key size={14} style={{ color: 'var(--accent)' }} />
          </div>
          <div>
            <h3 style={{ fontSize: 16, margin: 0, fontWeight: 600, letterSpacing: '-0.015em' }}>Passkeys (WebAuthn)</h3>
            <div style={{ fontSize: 12, color: 'var(--text-3)' }}>Biometrics, security keys, or password managers</div>
          </div>
        </div>
        <span
          className="mono"
          style={{
            fontSize: 10.5,
            fontWeight: 600,
            padding: '2px 8px',
            borderRadius: 999,
            background: passkeys.length > 0 ? 'var(--green-dim)' : 'var(--bg-2)',
            color: passkeys.length > 0 ? 'var(--green)' : 'var(--text-3)',
            border: '1px solid var(--line)',
            flexShrink: 0,
          }}
        >
          {passkeys.length > 0 ? `${passkeys.length} active` : 'Off'}
        </span>
      </div>

      {passkeys.length > 0 && (
        <PreferToggle method="passkey" preferred={user?.preferredSecondFactor ?? null} onPrefer={onPrefer} disabled={busy} />
      )}

      {namingId ? (
        <NameStep
          label="Passkey registered and enabled."
          placeholder="e.g. YubiKey, Bitwarden, MacBook"
          busy={busy}
          onSave={saveName}
          onSkip={() => setNamingId(null)}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {passkeys.length === 0 ? (
            <div style={{
              padding: '12px 14px', background: 'var(--bg-2)',
              border: '1px solid var(--line)', borderRadius: 'var(--radius)',
              display: 'flex', gap: 10, alignItems: 'center',
            }}>
              <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--text-3)' }} />
              <div style={{ fontSize: 13, color: 'var(--text-3)' }}>No passkey registered</div>
            </div>
          ) : (
            passkeys.map((passkey) => (
              <CredentialRow
                key={passkey.id}
                credential={passkey}
                disabled={busy}
                onRemove={() => setRemoveTarget(passkey)}
              />
            ))
          )}

          {passkeys.length === 1 && (
            <div className="hint" style={{ color: 'var(--accent)' }}>
              Add a second passkey — with only one registered, losing that device locks you out.
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, alignItems: 'center', paddingTop: 4, flexWrap: 'wrap' }}>
            <motion.button
              whileTap={{ scale: 0.97 }}
              className="btn btn-primary btn-sm"
              onClick={add}
              disabled={busy || !supported}
            >
              <Icons.Plus size={14} /> Add passkey
            </motion.button>
            {!supported && (
              <span className="hint">This browser does not support passkeys.</span>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!removeTarget}
        onClose={() => setRemoveTarget(null)}
        onConfirm={remove}
        title="Remove passkey"
        message={
          passkeys.length === 1
            ? `Remove "${removeTarget?.name}"? This is your last passkey.`
            : `Remove "${removeTarget?.name}"? It will no longer work at sign-in.`
        }
        confirmText="Remove"
        confirmVariant="danger"
        loading={busy}
      />
    </div>
  );
}

function BackupCodesCard({ user, refreshUser }: any) {
  const totpCount = user?.totpDevices?.length ?? 0;
  const passkeyCount = user?.passkeys?.length ?? 0;
  const hasTwoFactor = totpCount > 0 || passkeyCount > 0;
  const remaining = user?.backupCodesRemaining ?? 0;
  const total = user?.backupCodesTotal ?? 0;

  // Kept strictly in memory so codes are never persisted in browser storage.
  const [codes, setCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);

  const generate = async () => {
    setBusy(true);
    try {
      const response = await api.generateBackupCodes();
      const generated: string[] = response.data?.codes ?? [];
      setCodes(generated);
      setConfirmRegenerate(false);
      await refreshUser();
      toast.success(total > 0 ? 'New backup codes generated' : 'Backup codes generated');
    } catch (error: any) {
      toast.error(error.message || 'Could not generate backup codes');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyAll = async () => {
    if (!codes?.length) return;
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      toast.success('Backup codes copied');
    } catch {
      toast.error('Could not copy backup codes');
    }
  };

  const handleDownload = () => {
    if (!codes?.length) return;
    const content = [
      'EdgeBalancer Backup Codes',
      'Each code can be used once to sign in if you lose access to your authenticator app or passkey.',
      '',
      ...codes,
      '',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'edgebalancer-backup-codes.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="feature-card" style={{ padding: 'clamp(18px, 2.5vw, 24px)', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 30, height: 30, borderRadius: 8,
            background: 'var(--bg-2)', border: '1px solid var(--line)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            <Icons.Lock size={14} style={{ color: 'var(--accent)' }} />
          </div>
          <div>
            <h3 style={{ fontSize: 16, margin: 0, fontWeight: 600, letterSpacing: '-0.015em' }}>Backup Codes</h3>
            <div style={{ fontSize: 12, color: 'var(--text-3)' }}>Single-use 8-digit sign-in recovery codes</div>
          </div>
        </div>
        <span
          className="mono"
          style={{
            fontSize: 10.5,
            fontWeight: 600,
            padding: '2px 8px',
            borderRadius: 999,
            background: remaining > 0 ? 'var(--green-dim)' : 'var(--bg-2)',
            color: remaining > 0 ? 'var(--green)' : 'var(--text-3)',
            border: '1px solid var(--line)',
            flexShrink: 0,
          }}
        >
          {total > 0 ? `${remaining} / ${total} remaining` : 'Not set'}
        </span>
      </div>

      {!hasTwoFactor ? (
        <div style={{
          padding: '12px 14px', background: 'var(--bg-2)',
          border: '1px solid var(--line)', borderRadius: 'var(--radius)',
          display: 'flex', gap: 10, alignItems: 'center',
        }}>
          <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--text-3)', flexShrink: 0 }} />
          <div style={{ fontSize: 13, color: 'var(--text-3)' }}>
            Enable an authenticator app or passkey first to generate backup codes.
          </div>
        </div>
      ) : codes ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div style={{
            padding: '12px 14px',
            background: 'var(--bg-2)',
            border: '1px solid var(--accent)',
            borderRadius: 'var(--radius)',
            fontSize: 12.5,
            color: 'var(--text)',
            lineHeight: 1.5,
          }}>
            Save these codes somewhere safe. They will not be shown again once you close or leave this page.
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              gap: 8,
            }}
          >
            {codes.map((code) => (
              <div
                key={code}
                className="mono"
                style={{
                  padding: '10px 12px',
                  textAlign: 'center',
                  fontSize: 14,
                  fontWeight: 600,
                  letterSpacing: '0.06em',
                  background: 'var(--bg-2)',
                  border: '1px solid var(--line)',
                  borderRadius: 'var(--radius)',
                  color: 'var(--text)',
                }}
              >
                {code}
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleCopyAll}>
              <Icons.Copy size={14} /> Copy all
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleDownload}>
              <Icons.Download size={14} /> Download .txt
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setCodes(null)}>
              <Icons.Check size={14} /> Done / Hide codes
            </button>
          </div>
        </motion.div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{
            padding: '12px 14px', background: 'var(--bg-2)',
            border: '1px solid var(--line)', borderRadius: 'var(--radius)',
            display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap',
          }}>
            <div style={{ fontSize: 13, color: 'var(--text-2)' }}>
              {total > 0
                ? `${remaining} of ${total} backup codes remaining. Each code can only be used once at sign-in.`
                : 'Generate 5 single-use codes in case you lose access to your authenticator app or passkey.'}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center', paddingTop: 4, flexWrap: 'wrap' }}>
            <motion.button
              whileTap={{ scale: 0.97 }}
              className="btn btn-primary btn-sm"
              disabled={busy || !hasTwoFactor}
              onClick={() => (total > 0 ? setConfirmRegenerate(true) : generate())}
            >
              {total > 0 ? <Icons.Refresh size={14} /> : <Icons.Plus size={14} />}
              {total > 0 ? 'Regenerate backup codes' : 'Generate backup codes'}
            </motion.button>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmRegenerate}
        onClose={() => setConfirmRegenerate(false)}
        onConfirm={generate}
        title="Regenerate backup codes"
        message="All previous backup codes will be invalidated immediately and replaced with 5 new codes."
        confirmText="Regenerate"
        confirmVariant="danger"
        loading={busy}
      />
    </div>
  );
}

function CloudflareTab({ user, refreshUser }: any) {
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [credentials, setCredentials] = useState<{ accountId: string | null; apiToken: string | null }>({
    accountId: null,
    apiToken: null,
  });
  const [formData, setFormData] = useState({ accountId: '', apiToken: '' });

  const isOAuth = user?.cloudflareOAuthConnected;

  useEffect(() => {
    if (user?.hasCloudflareCredentials && !isOAuth) fetchCredentials();
  }, [user]);

  const fetchCredentials = async () => {
    try {
      const response = await api.getCloudflareCredentials();
      if (response.success && response.data) {
        setCredentials({
          accountId: response.data.accountId,
          apiToken: response.data.apiToken,
        });
      }
    } catch {
      // Silent fail
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.accountId.trim()) {
      toast.error('Account ID is required');
      return;
    }
    if (!formData.apiToken.trim()) {
      toast.error('API Token is required');
      return;
    }

    setLoading(true);
    try {
      await api.updateCloudflareCredentials({
        accountId: formData.accountId,
        apiToken: formData.apiToken,
      });
      toast.success('Cloudflare credentials updated successfully');
      await refreshUser();
      await fetchCredentials();
      setEditing(false);
      setFormData({ accountId: '', apiToken: '' });
    } catch (error: any) {
      toast.error(error.message || 'Failed to update credentials');
    } finally {
      setLoading(false);
    }
  };

  const handleOAuthConnect = async () => {
    setLoading(true);
    try {
      const response = await api.getCloudflareOAuthUrl();
      if (response.data?.url) {
        window.location.href = response.data.url;
      } else {
        toast.error('Failed to generate authorization URL');
        setLoading(false);
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to connect to Cloudflare');
      setLoading(false);
    }
  };

  const handleOAuthDisconnect = async () => {
    setLoading(true);
    try {
      await api.disconnectCloudflareOAuth();
      toast.success('Cloudflare OAuth disconnected');
      await refreshUser();
    } catch (error: any) {
      toast.error(error.message || 'Failed to disconnect');
    } finally {
      setLoading(false);
    }
  };

  const handleManualDisconnect = async () => {
    setLoading(true);
    try {
      await api.updateCloudflareCredentials({ accountId: '', apiToken: '' });
      toast.success('Manual credentials removed');
      await refreshUser();
    } catch (error: any) {
      toast.error(error.message || 'Failed to disconnect');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
      className="feature-card"
      style={{
        padding: 'clamp(18px, 2.5vw, 24px)',
        position: 'relative',
        overflow: 'hidden',
        borderColor: CF_ORANGE_BORDER,
      }}
    >
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: 3,
        background: CF_ORANGE,
      }} />

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: 9,
            background: CF_ORANGE_DIM,
            border: `1px solid ${CF_ORANGE_BORDER}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Icons.Cloud size={16} style={{ color: CF_ORANGE }} />
        </div>
        <div>
          <div className="kicker" style={{ fontSize: 10, color: CF_ORANGE }}>CLOUDFLARE INTEGRATION</div>
          <h2 style={{ fontSize: 18, margin: 0, letterSpacing: '-0.02em', fontWeight: 600 }}>
            Cloudflare Connection
          </h2>
        </div>
      </div>

      <p style={{ fontSize: 13, color: 'var(--text-3)', margin: '0 0 20px', lineHeight: 1.55 }}>
        {isOAuth
          ? 'Connected via Cloudflare OAuth. Access tokens refresh automatically.'
          : 'API tokens are encrypted at rest with AES-256-GCM and never exposed to the browser.'}
      </p>

      {user?.hasCloudflareCredentials ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{
            padding: '12px 14px',
            background: CF_ORANGE_DIM,
            border: `1px solid ${CF_ORANGE_BORDER}`,
            borderRadius: 'var(--radius)',
            display: 'flex', gap: 12, alignItems: 'center',
          }}>
            <div style={{
              width: 8, height: 8, borderRadius: '50%',
              background: CF_ORANGE,
              boxShadow: `0 0 8px ${CF_ORANGE}`,
              flexShrink: 0,
            }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, color: 'var(--text)', fontWeight: 500 }}>
                {isOAuth ? 'Connected via OAuth' : 'Connected via API Token'}
              </div>
              <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-3)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {isOAuth
                  ? 'Automatic connection — no manual token needed'
                  : `Account ID: ${credentials.accountId || '••••'}`}
              </div>
            </div>
          </div>

          <div style={{
            padding: '14px', background: 'var(--bg-2)',
            border: '1px solid var(--line)', borderRadius: 'var(--radius)',
          }}>
            <div style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-2)', marginBottom: 10 }}>
              Connection actions
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {!isOAuth && (
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  className="btn btn-primary btn-sm"
                  onClick={handleOAuthConnect}
                  disabled={loading}
                >
                  <Icons.Cloud size={14} /> Switch to OAuth
                </motion.button>
              )}
              {isOAuth && (
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  className="btn btn-ghost btn-sm"
                  onClick={() => setEditing((prev) => !prev)}
                  disabled={loading}
                >
                  <Icons.Key size={14} /> {editing ? 'Hide Manual Form' : 'Switch to Manual Token'}
                </motion.button>
              )}
              <motion.button
                whileTap={{ scale: 0.97 }}
                className="btn btn-ghost btn-sm"
                onClick={isOAuth ? handleOAuthDisconnect : handleManualDisconnect}
                disabled={loading}
                style={{ color: 'var(--red)' }}
              >
                <Icons.Trash size={14} /> Disconnect
              </motion.button>
            </div>
          </div>

          <AnimatePresence>
            {editing && isOAuth && (
              <motion.form
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                style={{ overflow: 'hidden' }}
                onSubmit={handleSubmit}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingTop: 4 }}>
                  <div style={{
                    padding: '10px 12px', background: 'var(--accent-dim)',
                    border: '1px solid rgba(0, 113, 227, 0.3)', borderRadius: 'var(--radius)',
                    fontSize: 12.5, color: 'var(--text-2)',
                  }}>
                    Switching to a manual token will disconnect your OAuth session.
                  </div>
                  <div className="field">
                    <label className="field-label">
                      Cloudflare Account ID <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      className="input input-mono"
                      placeholder="32-character hexadecimal account ID"
                      value={formData.accountId}
                      onChange={(e) => setFormData({ ...formData, accountId: e.target.value })}
                      disabled={loading}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">
                      Cloudflare API Token <span className="req">*</span>
                    </label>
                    <input
                      type="password"
                      className="input input-mono"
                      placeholder="Paste your API token here"
                      value={formData.apiToken}
                      onChange={(e) => setFormData({ ...formData, apiToken: e.target.value })}
                      disabled={loading}
                    />
                    <div className="hint">
                      Token must have <span className="mono" style={{ color: 'var(--accent)' }}>{permissionSummary()}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
                      {loading ? 'Verifying…' : 'Save Credentials'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setEditing(false);
                        setFormData({ accountId: '', apiToken: '' });
                      }}
                      disabled={loading}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center' }}>
          <motion.button
            whileTap={{ scale: 0.98 }}
            onClick={handleOAuthConnect}
            disabled={loading}
            style={{
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 10,
              width: '100%', padding: '12px 20px', borderRadius: 'var(--radius-xl)',
              fontSize: 14.5, fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer',
              border: `1px solid ${CF_ORANGE}`,
              background: CF_ORANGE,
              color: '#fff',
              opacity: loading ? 0.7 : 1,
              boxShadow: '0 1px 2px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.18)',
            }}
          >
            <Icons.Cloud size={17} />
            {loading ? 'Redirecting…' : 'Connect with Cloudflare'}
            {!loading && <Icons.Arrow size={14} />}
          </motion.button>

          <div style={{
            display: 'flex', alignItems: 'center', gap: 12, width: '100%',
            color: 'var(--text-3)', fontSize: 12.5,
          }}>
            <div style={{ flex: 1, height: 1, background: 'var(--line)' }} />
            <span>or</span>
            <div style={{ flex: 1, height: 1, background: 'var(--line)' }} />
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setEditing((prev) => !prev)}
            disabled={loading}
            style={{ color: 'var(--text-2)' }}
          >
            <Icons.Key size={14} />
            {editing ? 'Hide manual token form' : 'Enter API token manually'}
          </button>

          <AnimatePresence>
            {editing && (
              <motion.form
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                style={{ overflow: 'hidden', width: '100%' }}
                onSubmit={handleSubmit}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingTop: 4 }}>
                  <div className="field">
                    <label className="field-label">
                      Cloudflare Account ID <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      className="input input-mono"
                      placeholder="32-character hexadecimal account ID"
                      value={formData.accountId}
                      onChange={(e) => setFormData({ ...formData, accountId: e.target.value })}
                      disabled={loading}
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">
                      Cloudflare API Token <span className="req">*</span>
                    </label>
                    <input
                      type="password"
                      className="input input-mono"
                      placeholder="Paste your API token here"
                      value={formData.apiToken}
                      onChange={(e) => setFormData({ ...formData, apiToken: e.target.value })}
                      disabled={loading}
                    />
                    <div className="hint">
                      Token must have <span className="mono" style={{ color: 'var(--accent)' }}>{permissionSummary()}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
                      {loading ? 'Verifying…' : 'Save Credentials'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => {
                        setEditing(false);
                        setFormData({ accountId: '', apiToken: '' });
                      }}
                      disabled={loading}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Cloudflare Permissions & Security Guarantees */}
      <div
        style={{
          marginTop: 20,
          paddingTop: 16,
          borderTop: '1px solid var(--line)',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        {!isOAuth && (
          <div style={{ padding: '10px 12px', borderRadius: 'var(--radius)', background: 'var(--bg-2)', border: '1px solid var(--line)' }}>
            <div className="kicker" style={{ fontSize: 9.5, marginBottom: 4 }}>REQUIRED CLOUDFLARE PERMISSIONS</div>
            <div className="mono" style={{ fontSize: 11.5, color: 'var(--accent)', lineHeight: 1.5 }}>
              {permissionSummary()}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-3)', marginTop: 4 }}>
              In Cloudflare: <strong style={{ fontWeight: 500, color: 'var(--text-2)' }}>Account API tokens → Create a token → Start from scratch (Custom)</strong>. Used for deploying Worker scripts, attaching custom domains/routes, and auto-creating DNS A records for raw-IP origins.
            </div>
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 14px', fontSize: 11.5, color: 'var(--text-3)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Icons.Lock size={12} style={{ color: 'var(--green)' }} />
            AES-256-GCM encrypted at rest
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Icons.Shield size={12} style={{ color: 'var(--accent)' }} />
            1:1 Cloudflare account lock
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Icons.Server size={12} style={{ color: 'var(--text-2)' }} />
            Server-only API proxy
          </span>
        </div>
      </div>
    </motion.div>
  );
}
