import { lookupIpInfo } from '../../../modules/ai/services/tools/diagnostics/ip-lookup.tool';

describe('lookupIpInfo', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.clearAllMocks();
  });

  it('falls back in order ip-api -> ipwho -> geoiplookup and dedupes ips', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ status: 'fail' }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            country: 'India',
            region: 'West Bengal',
            city: 'Kolkata',
            postal: '700108',
            timezone: { id: 'Asia/Kolkata' },
            latitude: 22.5626,
            longitude: 88.363,
            connection: { asn: 13335, isp: 'Cloudflare, Inc.' },
          }),
          { status: 200 },
        ),
      );
    global.fetch = fetchMock as typeof fetch;

    const res = await lookupIpInfo({ ips: ['104.28.242.147', '104.28.242.147'] });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.results).toHaveLength(1);
    expect(res.results[0]).toMatchObject({
      ip: '104.28.242.147',
      country: 'India',
      city: 'Kolkata',
      provider: 'ipwho',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toContain('ip-api.com');
    expect(fetchMock.mock.calls[1][0]).toContain('ipwho.is');
  });

  it('blocks private, loopback, reserved, and invalid IPs and enforces max 3', async () => {
    const res = await lookupIpInfo({ ips: ['127.0.0.1', '252.57.244.146', 'not-an-ip'] });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.results.every((r) => Boolean(r.error))).toBe(true);

    const tooMany = await lookupIpInfo({
      ips: ['1.1.1.1', '8.8.8.8', '8.8.4.4', '9.9.9.9'],
    });
    expect(tooMany.ok).toBe(false);
    if (tooMany.ok) return;
    expect(tooMany.error).toMatch(/max 3/i);
  });
});
