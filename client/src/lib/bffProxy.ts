const HOP_BY_HOP_REQUEST_HEADERS = new Set([
  'host',
  'connection',
  'content-length',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailers',
  'transfer-encoding',
  'upgrade',
  'accept-encoding',
]);

const HOP_BY_HOP_RESPONSE_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailers',
  'transfer-encoding',
  'upgrade',
  'content-encoding',
  'content-length',
  'set-cookie',
]);

export function getBackendBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL || 'https://apiedge.nexoral.in';
  return raw.replace(/\/+$/, '');
}

/**
 * Proxies an incoming Next.js Route Handler request to the Fastify backend,
 * preserving cookies (including multi-value Set-Cookie), headers, and unbuffered
 * streaming bodies (e.g. SSE).
 */
export async function proxyToBackend(request: Request, upstreamPath: string): Promise<Response> {
  const incomingUrl = new URL(request.url);
  const targetUrl = `${getBackendBaseUrl()}${upstreamPath}${incomingUrl.search}`;

  const forwardHeaders = new Headers();
  request.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_REQUEST_HEADERS.has(key.toLowerCase())) {
      forwardHeaders.set(key, value);
    }
  });

  const init: RequestInit = {
    method: request.method,
    headers: forwardHeaders,
    redirect: 'manual',
  };

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const bodyBuffer = await request.arrayBuffer();
    if (bodyBuffer.byteLength > 0) {
      init.body = bodyBuffer;
    }
    const contentType = request.headers.get('content-type');
    if (contentType) {
      forwardHeaders.set('content-type', contentType);
    }
  }

  let upstreamRes: Response;
  try {
    upstreamRes = await fetch(targetUrl, init);
  } catch {
    return new Response(
      JSON.stringify({ success: false, message: 'Upstream service unavailable' }),
      {
        status: 502,
        headers: { 'content-type': 'application/json' },
      }
    );
  }

  const responseHeaders = new Headers();
  upstreamRes.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_RESPONSE_HEADERS.has(key.toLowerCase())) {
      responseHeaders.append(key, value);
    }
  });

  const headersWithGetSetCookie = upstreamRes.headers as Headers & {
    getSetCookie?: () => string[];
  };
  const setCookies =
    typeof headersWithGetSetCookie.getSetCookie === 'function'
      ? headersWithGetSetCookie.getSetCookie()
      : upstreamRes.headers.get('set-cookie')
        ? [upstreamRes.headers.get('set-cookie') as string]
        : [];

  for (const cookie of setCookies) {
    responseHeaders.append('set-cookie', cookie);
  }

  return new Response(upstreamRes.body, {
    status: upstreamRes.status,
    statusText: upstreamRes.statusText,
    headers: responseHeaders,
  });
}
