import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const response = NextResponse.next();
  response.headers.set('Vary', 'Accept, Accept-Encoding');

  const accept = request.headers.get('accept') || '';
  if (accept.includes('text/markdown') || accept.includes('text/plain')) {
    response.headers.set('Content-Type', 'text/markdown; charset=utf-8');
  }

  return response;
}

export const config = {
  matcher: ['/((?!api/|sw\\.js|manifest\\.json|icons/).*)'],
};
