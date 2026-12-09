import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/** Gym app pages (owner, front desk and trainer all use the same routes; the UI changes by login). */
const GYM_ROUTES = ['/dashboard', '/attendance', '/members', '/enquiries', '/payments', '/memberships', '/trainers', '/staff', '/expenses', '/reports', '/settings'];
const isGymRoute = (p: string) => GYM_ROUTES.some((r) => p === r || p.startsWith(r + '/'));

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get('gyment_token')?.value;

  // old links: /gym-admin/... → new short routes
  if (pathname === '/gym-admin' || pathname.startsWith('/gym-admin/')) {
    const rest = pathname.slice('/gym-admin'.length);
    return NextResponse.redirect(new URL((rest || '/dashboard') + search, request.url), 308);
  }

  // Protect SuperAdmin routes (except /super-admin/login)
  if (pathname.startsWith('/super-admin')) {
    if (pathname === '/super-admin/login') {
      if (token) return NextResponse.redirect(new URL('/super-admin', request.url));
      return NextResponse.next();
    }
    if (!token) {
      const loginUrl = new URL('/super-admin/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Protect gym app routes
  if (isGymRoute(pathname) && !token) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/super-admin/:path*', '/gym-admin', '/gym-admin/:path*',
    '/dashboard/:path*', '/attendance/:path*', '/members/:path*', '/enquiries/:path*', '/payments/:path*',
    '/memberships/:path*', '/trainers/:path*', '/staff/:path*', '/expenses/:path*', '/reports/:path*', '/settings/:path*',
    '/login',
  ],
};
