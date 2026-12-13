import net from 'node:net';
import { tool } from '@langchain/core/tools';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { isBlockedIp } from './check-origin-url.tool';
import { fail, ok } from '../shared';
import type { ToolContext } from '../types';

const MAX_BATCH_IPS = 3;
const FETCH_TIMEOUT_MS = 3000;

export interface IpInfoResult {
  ip: string;
  country?: string | null;
  region?: string | null;
  city?: string | null;
  postalCode?: string | null;
  timezone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isp?: string | null;
  asn?: string | null;
  provider?: string;
  error?: string;
}

interface Provider {
  name: string;
  url: (ip: string) => string;
  parse: (data: any, ip: string) => IpInfoResult | null;
}

const PROVIDERS: Provider[] = [
  {
    name: 'ip-api',
    url: (ip) => `http://ip-api.com/json/${encodeURIComponent(ip)}`,
    parse: (d, ip) => {
      if (!d || d.status !== 'success') return null;
      return {
        ip,
        country: d.country ?? d.countryCode ?? null,
        region: d.regionName ?? null,
        city: d.city ?? null,
        postalCode: d.zip ?? null,
        timezone: d.timezone ?? null,
        latitude: typeof d.lat === 'number' ? d.lat : null,
        longitude: typeof d.lon === 'number' ? d.lon : null,
        isp: d.isp ?? d.org ?? null,
        asn: d.as ?? null,
        provider: 'ip-api',
      };
    },
  },
  {
    name: 'ipwho',
    url: (ip) => `https://ipwho.is/${encodeURIComponent(ip)}`,
    parse: (d, ip) => {
      if (!d || d.success === false) return null;
      return {
        ip,
        country: d.country ?? d.country_code ?? null,
        region: d.region ?? null,
        city: d.city ?? null,
        postalCode: d.postal ?? null,
        timezone: d.timezone?.id ?? null,
        latitude: typeof d.latitude === 'number' ? d.latitude : null,
        longitude: typeof d.longitude === 'number' ? d.longitude : null,
        isp: d.connection?.isp ?? d.connection?.org ?? null,
        asn: d.connection?.asn ? `AS${d.connection.asn}` : null,
        provider: 'ipwho',
      };
    },
  },
  {
    name: 'geoiplookup',
    url: (ip) => `https://json.geoiplookup.io/${encodeURIComponent(ip)}`,
    parse: (d, ip) => {
      if (!d || d.success === false || !d.country_name) return null;
      return {
        ip,
        country: d.country_name ?? d.country_code ?? null,
        region: d.region ?? null,
        city: d.city ?? null,
        postalCode: d.postal_code ?? null,
        timezone: d.timezone_name ?? null,
        latitude: typeof d.latitude === 'number' ? d.latitude : null,
        longitude: typeof d.longitude === 'number' ? d.longitude : null,
        isp: d.isp ?? d.org ?? null,
        asn: d.asn ?? null,
        provider: 'geoiplookup',
      };
    },
  },
];

async function lookupOneIp(
  rawIp: string,
  log?: { info: (msg: string) => void; warn?: (msg: string) => void },
): Promise<IpInfoResult> {
  const ip = rawIp.trim();
  if (!net.isIP(ip)) return { ip, error: 'Invalid IP address.' };
  if (isBlockedIp(ip)) return { ip, error: 'Refusing to look up private, loopback, or reserved IP addresses.' };

  for (const provider of PROVIDERS) {
    try {
      const res = await fetch(provider.url(ip), {
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!res.ok) continue;
      const parsed = provider.parse(await res.json(), ip);
      if (!parsed) continue;

      log?.info(`lookup_ip_info ${ip} → ${provider.name}`);
      return parsed;
    } catch {
      // Try next fallback provider
    }
  }

  return { ip, error: 'All IP lookup providers failed or returned no data.' };
}

export async function lookupIpInfo({
  ips,
  log,
}: {
  ips?: string[];
  log?: { info: (msg: string) => void; warn?: (msg: string) => void };
}) {
  const requested = Array.isArray(ips)
    ? [...new Set(ips.map((v) => String(v).trim()).filter(Boolean))]
    : [];

  if (requested.length === 0) return { ok: false as const, error: 'Provide at least one IP address in ips.' };
  if (requested.length > MAX_BATCH_IPS) {
    return { ok: false as const, error: `Too many IP addresses requested (max ${MAX_BATCH_IPS}).` };
  }

  const results = await Promise.all(requested.map((ip) => lookupOneIp(ip, log)));
  return { ok: true as const, results };
}

export function lookupIpInfoTool(ctx: ToolContext): StructuredToolInterface {
  return tool(
    async ({ ips }: { ips: string[] }) => {
      const res = await lookupIpInfo({ ips, log: ctx.log });
      return res.ok ? ok({ results: res.results }) : fail(res.error);
    },
    {
      name: 'lookup_ip_info',
      description:
        'Look up geolocation, timezone, ISP, and ASN details for one or more public IP addresses in parallel (max 3) with automatic provider fallback.',
      verboseParsingErrors: true,
      schema: {
        type: 'object',
        properties: {
          ips: {
            type: 'array',
            items: { type: 'string' },
            description: `One or more public IPv4 or IPv6 addresses to look up in parallel (max ${MAX_BATCH_IPS}).`,
          },
        },
        required: ['ips'],
      },
    },
  );
}
