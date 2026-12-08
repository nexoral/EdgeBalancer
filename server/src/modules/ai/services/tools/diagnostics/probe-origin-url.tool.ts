import dns from 'node:dns/promises';
import net from 'node:net';
import { tool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

const PROBE_TIMEOUT_MS = 5000;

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

export function probeOriginUrlTool(ctx: ToolContext): StructuredToolInterface {
  return tool(
    async ({ url }: { url: string }) => {
      let parsed: URL;
      try {
        parsed = new URL(url.trim());
      } catch {
        return fail('Invalid URL.');
      }

      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return fail('Only http:// and https:// URLs are supported.');
      }

      const hostname = parsed.hostname.replace(/^\[|\]$/g, '');
      if (net.isIP(hostname)) {
        if (isBlockedIp(hostname)) {
          return fail('Refusing to probe private, loopback, or reserved IP addresses.');
        }
      } else {
        try {
          const addresses = await dns.lookup(hostname, { all: true });
          if (addresses.length === 0 || addresses.some((entry) => isBlockedIp(entry.address))) {
            return fail('Hostname resolves to a private, loopback, or reserved IP address.');
          }
        } catch {
          return fail(`DNS lookup failed for ${hostname}.`);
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
        return ok({
          url: parsed.toString(),
          reachable: true,
          status: res.status,
          statusText: res.statusText,
          latencyMs,
          redirectLocation: res.headers.get('location'),
        });
      } catch (err: any) {
        const latencyMs = Math.round(performance.now() - started);
        return ok({
          url: parsed.toString(),
          reachable: false,
          latencyMs,
          error: err?.message || 'Connection failed',
        });
      }
    },
    {
      name: 'probe_origin_url',
      description: 'Probe a public origin URL (http/https) to check reachability, HTTP status, redirect target, and response latency in ms before deploying or during RCA.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          url: { type: 'string', description: 'Public http:// or https:// origin URL to probe' },
        },
        required: ['url'],
      },
    }
  );
}
