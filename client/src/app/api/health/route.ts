import { proxyToBackend } from '@/lib/bffProxy';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  return proxyToBackend(request, '/health');
}
