/**
 * @jest-environment node
 */
import { proxyToBackend } from '@/lib/bffProxy';
import { GET as healthGet } from '@/app/api/health/route';
import { GET as catchAllGet, POST as catchAllPost } from '@/app/api/[...path]/route';

describe('bffProxy', () => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = { ...originalEnv, NEXT_PUBLIC_API_URL: 'http://localhost:8000' };
  });

  afterEach(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('forwards path, query params, cookies, and idempotency headers to Fastify', async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { items: [] } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
    global.fetch = fetchMock as typeof fetch;

    const req = new Request('http://localhost:3000/api/loadbalancers?status=active&search=edge', {
      method: 'GET',
      headers: {
        cookie: 'token=abc123',
        'idempotency-key': 'idem-1',
        host: 'localhost:3000',
      },
    });

    const res = await catchAllGet(req, {
      params: Promise.resolve({ path: ['loadbalancers'] }),
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, data: { items: [] } });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [targetUrl, init] = fetchMock.mock.calls[0];
    expect(targetUrl).toBe('http://localhost:8000/api/loadbalancers?status=active&search=edge');
    expect(init.method).toBe('GET');

    const forwardedHeaders = init.headers as Record<string, string>;
    expect(forwardedHeaders['cookie']).toBe('token=abc123');
    expect(forwardedHeaders['idempotency-key']).toBe('idem-1');
    expect(forwardedHeaders['host']).toBeUndefined();
  });

  it('preserves multiple Set-Cookie headers from upstream', async () => {
    const upstreamHeaders = new Headers({ 'content-type': 'application/json' });
    upstreamHeaders.append('set-cookie', 'token=jwt-val; Path=/; HttpOnly; SameSite=Strict');
    upstreamHeaders.append('set-cookie', 'eb_2fa=challenge-val; Path=/; HttpOnly; SameSite=Strict');

    const fetchMock = jest.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: upstreamHeaders,
      })
    );
    global.fetch = fetchMock as typeof fetch;

    const req = new Request('http://localhost:3000/api/auth/google', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ idToken: 'firebase-token' }),
    });

    const res = await catchAllPost(req, {
      params: Promise.resolve({ path: ['auth', 'google'] }),
    });

    expect(res.status).toBe(200);
    const [, init] = fetchMock.mock.calls[0];
    expect((init.headers as Record<string, string>)['content-type']).toBe('application/json');
    expect(new TextDecoder().decode(init.body as ArrayBuffer)).toBe(
      JSON.stringify({ idToken: 'firebase-token' })
    );
    expect(res.headers.getSetCookie()).toEqual([
      'token=jwt-val; Path=/; HttpOnly; SameSite=Strict',
      'eb_2fa=challenge-val; Path=/; HttpOnly; SameSite=Strict',
    ]);
  });

  it('streams SSE response bodies without buffering', async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('event: status\ndata: {"step":"start"}\n\n'));
        controller.enqueue(encoder.encode('event: done\ndata: {"ok":true}\n\n'));
        controller.close();
      },
    });

    global.fetch = jest.fn().mockResolvedValue(
      new Response(stream, {
        status: 200,
        headers: { 'content-type': 'text/event-stream' },
      })
    ) as typeof fetch;

    const req = new Request('http://localhost:3000/api/ai/generate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt: 'create lb' }),
    });

    const res = await proxyToBackend(req, '/api/ai/generate');

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/event-stream');
    expect(await res.text()).toBe(
      'event: status\ndata: {"step":"start"}\n\nevent: done\ndata: {"ok":true}\n\n'
    );
  });

  it('routes /api/health to upstream /health', async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: 'ok' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
    global.fetch = fetchMock as typeof fetch;

    const res = await healthGet(new Request('http://localhost:3000/api/health'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:8000/health');
  });

  it('returns 502 JSON when upstream fetch fails', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('ECONNREFUSED')) as typeof fetch;

    const res = await proxyToBackend(
      new Request('http://localhost:3000/api/auth/me'),
      '/api/auth/me'
    );

    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({
      success: false,
      message: 'Upstream service unavailable',
    });
  });

  it('seals upstream token into eb_sid and unseals incoming eb_sid when BFF_COOKIE_SECRET is set', async () => {
    process.env.BFF_COOKIE_SECRET =
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

    const jwt = 'eyJhbGciOiJIUzI1NiJ9.payload.sig';
    const loginHeaders = new Headers({ 'content-type': 'application/json' });
    loginHeaders.append('set-cookie', `token=${jwt}; Path=/; HttpOnly; SameSite=Strict`);

    global.fetch = jest.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true }), { status: 200, headers: loginHeaders })
    ) as typeof fetch;

    const loginRes = await proxyToBackend(
      new Request('http://localhost:3000/api/auth/google', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ idToken: 'fb' }),
      }),
      '/api/auth/google'
    );

    const setCookies = loginRes.headers.getSetCookie();
    expect(setCookies).toHaveLength(1);
    expect(setCookies[0].startsWith('eb_sid=')).toBe(true);
    expect(setCookies[0]).not.toContain(jwt);

    const ebSidPair = setCookies[0].split(';')[0];

    const meFetchMock = jest.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true }), { status: 200 })
    );
    global.fetch = meFetchMock as typeof fetch;

    await proxyToBackend(
      new Request('http://localhost:3000/api/auth/me', {
        headers: { cookie: ebSidPair },
      }),
      '/api/auth/me'
    );

    const forwardedCookie = (meFetchMock.mock.calls[0][1].headers as Record<string, string>)['cookie'];
    expect(forwardedCookie).toBe(`token=${jwt}`);
  });
});
