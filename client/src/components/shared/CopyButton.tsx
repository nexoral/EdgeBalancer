'use client';

import { useState } from 'react';
import { Icons } from '@/components/shared/Icons';

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--line)] bg-[var(--bg-1)] hover:border-[var(--accent)] text-[11px] font-mono text-[var(--text-2)] hover:text-[var(--text)] transition-colors cursor-pointer shrink-0"
      aria-label={copied ? 'Copied' : label}
    >
      {copied ? <Icons.Check size={12} stroke="var(--green)" /> : <Icons.Copy size={12} />}
      <span>{copied ? 'Copied' : label}</span>
    </button>
  );
}
