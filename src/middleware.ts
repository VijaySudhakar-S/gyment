import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/** Gym app pages (owner, front desk and trainer all use the same routes; the UI changes by login). */
const GYM_ROUTES = ['/dashboard', '/attendance', '/members', '/enquiries', '/payments', '/memberships', '/team', '/expenses', '/reports', '/settings'];
const isGymRoute = (p: string) => GYM_ROUTES.some((r) => p === r || p.startsWith(r + '/'));

/** Continue, and tell the root layout which page this is (public pages stay light). */
function next(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set('x-pathname', request.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get('gyment_token')?.value;

  // Trainers + Staff became one Team page
  if (pathname === '/staff' || pathname === '/trainers') {
    return NextResponse.redirect(new URL(`/team?tab=${pathname === '/staff' ? 'staff' : 'trainers'}`, request.url), 308);
  }

  // old links: /gym-admin/... → new short routes
  if (pathname === '/gym-admin' || pathname.startsWith('/gym-admin/')) {
    const rest = pathname.slice('/gym-admin'.length);
    return NextResponse.redirect(new URL((rest || '/dashboard') + search, request.url), 308);
  }

  // Protect SuperAdmin routes (except /super-admin/login)
  if (pathname.startsWith('/super-admin')) {
    if (pathname === '/super-admin/login') {
      if (token) return NextResponse.redirect(new URL('/super-admin', request.url));
      return next(request);
    }
    if (!token) {
      const loginUrl = new URL('/super-admin/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Protect the trainer app
  if ((pathname === '/trainer' || pathname.startsWith('/trainer/')) && !token) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Protect gym app routes
  if (isGymRoute(pathname) && !token) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return next(request);
}

export const config = {
  matcher: [
    '/', '/partner', '/partner/:path*', '/signup', '/forgot-password', '/reset-password', '/dealer/login', '/member/login', '/m/:path*',
    '/super-admin/:path*', '/gym-admin', '/gym-admin/:path*',
    '/dashboard/:path*', '/attendance/:path*', '/members/:path*', '/enquiries/:path*', '/payments/:path*',
    '/memberships/:path*', '/team/:path*', '/trainers', '/staff', '/expenses/:path*', '/reports/:path*', '/settings/:path*',
    '/trainer', '/trainer/:path*',
    '/login',
  ],
};
