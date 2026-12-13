import dns from 'node:dns/promises';
import net from 'node:net';
import { tool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

const PROBE_TIMEOUT_MS = 5000;
const MAX_BATCH_URLS = 20;

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

export function isBlockedIp(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (net.isIPv4(lower)) return isPrivateIpv4(lower);
  if (lower.startsWith('::ffff:')) return isPrivateIpv4(lower.slice(7));
  if (lower === '::1' || lower === '::') return true;
  if (lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) return true;
  return false;
}

async function probeOne(ctx: ToolContext, rawUrl: string) {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { url: rawUrl, reachable: false, error: 'Invalid URL.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { url: rawUrl, reachable: false, error: 'Only http:// and https:// URLs are supported.' };
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(hostname)) {
    if (isBlockedIp(hostname)) {
      return { url: rawUrl, reachable: false, error: 'Refusing to probe private, loopback, or reserved IP addresses.' };
    }
  } else {
    try {
      const addresses = await dns.lookup(hostname, { all: true });
      if (addresses.length === 0 || addresses.some((entry) => isBlockedIp(entry.address))) {
        return { url: rawUrl, reachable: false, error: 'Hostname resolves to a private, loopback, or reserved IP address.' };
      }
    } catch {
      return { url: rawUrl, reachable: false, error: `DNS lookup failed for ${hostname}.` };
    }
  }

  const started = performance.now();
  try {
    let res = await fetch(parsed.toString(), {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    if (res.status === 405) {
      res = await fetch(parsed.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      });
      await res.body?.cancel();
    }
    const latencyMs = Math.round(performance.now() - started);
    ctx.log.info(`probe_origin_url ${parsed.hostname} → ${res.status} (${latencyMs}ms)`);
    return {
      url: parsed.toString(),
      reachable: true,
      status: res.status,
      statusText: res.statusText,
      latencyMs,
      redirectLocation: res.headers.get('location'),
    };
  } catch (err: any) {
    const latencyMs = Math.round(performance.now() - started);
    return {
      url: parsed.toString(),
      reachable: false,
      latencyMs,
      error: err?.message || 'Connection failed',
    };
  }
}

export function probeOriginUrlTool(ctx: ToolContext): StructuredToolInterface {
  return tool(
    async ({ urls }: { urls: string[] }) => {
      const requested = Array.isArray(urls)
        ? [...new Set(urls.map((u) => String(u).trim()).filter(Boolean))]
        : [];

      if (requested.length === 0) return fail('Provide at least one URL in urls.');
      if (requested.length > MAX_BATCH_URLS) {
        return fail(`Too many URLs requested (max ${MAX_BATCH_URLS}).`);
      }

      const results = await Promise.all(requested.map((u) => probeOne(ctx, u)));
      return ok({ results });
    },
    {
      name: 'probe_origin_url',
      description:
        'Probe one or more public origin URLs (http/https) in parallel to check reachability, HTTP status, redirect target, and response latency in ms before deploying or during RCA.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          urls: {
            type: 'array',
            items: { type: 'string' },
            description: `One or more public http:// or https:// origin URLs to probe in parallel (max ${MAX_BATCH_URLS}).`,
          },
        },
        required: ['urls'],
      },
    }
  );
}
