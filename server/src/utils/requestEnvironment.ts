import type { AppRequest as Request } from '../types/http';

const getHeader = (req: Request, name: string): string | undefined => {
  const val = req.headers?.[name];
  return Array.isArray(val) ? val[0] : typeof val === 'string' ? val : undefined;
};

const formatLocalTime = (timeZone?: string): string | undefined => {
  if (!timeZone) return undefined;
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date());
  } catch {
    return undefined;
  }
};

const detectDeviceType = (ua: string, mobileHint?: string, viewport?: string): string => {
  if (mobileHint === '?1' || /mobi|iphone|android.*mobile/i.test(ua)) return 'Mobile';
  if (/ipad|tablet|android(?!.*mobile)/i.test(ua)) return 'Tablet';
  const width = viewport ? Number(viewport.split('x')[0]) : NaN;
  if (Number.isFinite(width)) {
    if (width < 768) return 'Mobile';
    if (width < 1024) return 'Tablet';
    if (width <= 1536) return 'Laptop';
  }
  return 'Desktop';
};

const detectBrowser = (ua: string): string | undefined => {
  const match = ua.match(/(Edg|OPR|Chrome|Firefox|Safari)\/(\d+)/);
  if (!match) return undefined;
  return `${match[1].replace('Edg', 'Edge').replace('OPR', 'Opera')} ${match[2]}`;
};

const detectOs = (ua: string, platformHint?: string): string | undefined =>
  platformHint?.replace(/"/g, '') ||
  (/Windows/i.test(ua)
    ? 'Windows'
    : /Mac OS X/i.test(ua)
      ? 'macOS'
      : /Android/i.test(ua)
        ? 'Android'
        : /iPhone|iPad|iOS/i.test(ua)
          ? 'iOS'
          : /Linux/i.test(ua)
            ? 'Linux'
            : undefined);

const formatNetworkSpeed = (network?: string): string | undefined => {
  if (network === '4g') return 'Fast (4G / Wi-Fi)';
  if (network === '3g') return 'Moderate (3G)';
  if (network === '2g') return 'Slow (2G)';
  if (network === 'slow-2g') return 'Very slow (2G)';
  return undefined;
};

const CONTINENT_NAMES: Record<string, string> = {
  AF: 'Africa',
  AN: 'Antarctica',
  AS: 'Asia',
  EU: 'Europe',
  NA: 'North America',
  OC: 'Oceania',
  SA: 'South America',
};

const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });
const formatCountry = (code?: string): string | undefined => {
  if (!code) return undefined;
  try {
    return countryNames.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
};

export function buildRequestEnvironment(req: Request): string {
  const clientCtx = req.body?.clientContext;
  const tz =
    getHeader(req, 'cf-timezone') ||
    (typeof clientCtx?.timezone === 'string' ? clientCtx.timezone.trim() : undefined);
  const localTime = formatLocalTime(tz);

  const viewport =
    typeof clientCtx?.viewport === 'string' && /^\d{2,5}x\d{2,5}$/.test(clientCtx.viewport)
      ? clientCtx.viewport
      : undefined;
  const page =
    typeof clientCtx?.path === 'string' && clientCtx.path.startsWith('/')
      ? clientCtx.path
      : undefined;
  const network =
    typeof clientCtx?.network === 'string' && /^(slow-2g|2g|3g|4g)$/.test(clientCtx.network)
      ? clientCtx.network
      : undefined;
  const downlink =
    typeof clientCtx?.downlinkMbps === 'number' &&
    Number.isFinite(clientCtx.downlinkMbps) &&
    clientCtx.downlinkMbps > 0 &&
    clientCtx.downlinkMbps <= 10000
      ? `${clientCtx.downlinkMbps} Mbps`
      : undefined;
  const dataSaver =
    typeof clientCtx?.saveData === 'boolean'
      ? (clientCtx.saveData ? 'On' : 'Off')
      : undefined;
  const displayMode =
    clientCtx?.displayMode === 'PWA' || clientCtx?.displayMode === 'browser'
      ? clientCtx.displayMode
      : undefined;
  const rawLatencyMs =
    typeof clientCtx?.sentAt === 'number' && Number.isFinite(clientCtx.sentAt) && clientCtx.sentAt > 0
      ? Date.now() - clientCtx.sentAt
      : NaN;
  const requestLatency =
    Number.isFinite(rawLatencyMs) && rawLatencyMs >= 0 && rawLatencyMs < 60000
      ? `${Math.round(rawLatencyMs)} ms`
      : undefined;

  const ua = getHeader(req, 'user-agent') || '';
  const lat = getHeader(req, 'cf-iplatitude');
  const lon = getHeader(req, 'cf-iplongitude');
  const coords = lat && lon ? `${lat}, ${lon}` : undefined;
  const language = getHeader(req, 'accept-language')?.split(',')[0]?.split(';')[0]?.trim();

  const entries: Array<[string, string | undefined]> = [
    ['Local time', localTime ?? new Date().toUTCString()],
    ['Timezone', tz],
    ['Connection', (getHeader(req, 'x-forwarded-proto') || req.protocol)?.toUpperCase()],
    ['Current page', page],
    ['Screen size', viewport],
    ['Device', detectDeviceType(ua, getHeader(req, 'sec-ch-ua-mobile'), viewport)],
    ['App mode', displayMode === 'PWA' ? 'Installed app' : displayMode === 'browser' ? 'Web browser' : undefined],
    ['Internet speed', formatNetworkSpeed(network)],
    ['Estimated download speed', downlink],
    ['Data saver', dataSaver],
    ['Request delay', requestLatency],
    ['Browser', detectBrowser(ua)],
    ['Operating system', detectOs(ua, getHeader(req, 'sec-ch-ua-platform'))],
    ['Language', language],
    ['IP address', getHeader(req, 'cf-connecting-ipv6') || getHeader(req, 'cf-connecting-ip') || getHeader(req, 'true-client-ip') || getHeader(req, 'x-forwarded-for')?.split(',')[0]?.trim() || req.ip],
    ['Country', formatCountry(getHeader(req, 'cf-ipcountry'))],
    ['Continent', (() => { const c = getHeader(req, 'cf-ipcontinent')?.toUpperCase(); return c ? (CONTINENT_NAMES[c] ?? c) : undefined; })()],
    ['State', getHeader(req, 'cf-region')],
    ['City', getHeader(req, 'cf-ipcity')],
    ['Postal code', getHeader(req, 'cf-postal-code')],
    ['Coordinates', coords],
    ['Network ID (ASN)', getHeader(req, 'cf-connecting-asn') || getHeader(req, 'cf-asn')],
  ];

  return entries
    .filter(
      (entry): entry is [string, string] =>
        typeof entry[1] === 'string' &&
        entry[1].trim().length > 0 &&
        entry[1].trim().toLowerCase() !== 'unknown'
    )
    .map(([k, v]) => `- ${k}: ${v.replace(/[\r\n<>]+/g, ' ').trim().slice(0, 240)}`)
    .join('\n');
}
