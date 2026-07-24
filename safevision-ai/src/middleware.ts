import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip public and informational status pages
  if (
    pathname === '/admin/login' || 
    pathname === '/police/login' || 
    pathname === '/police/register' ||
    pathname === '/police/rejected' ||
    pathname === '/police/pending'
  ) {
    return NextResponse.next();
  }

  // Check if it's a protected route
  const isAdminRoute = pathname.startsWith('/admin');
  const isPoliceRoute = pathname.startsWith('/police');

  if (isAdminRoute || isPoliceRoute) {
    const sessionCookie = request.cookies.get('sv_session');

    if (!sessionCookie) {
      // Missing authentication
      return NextResponse.redirect(new URL(isAdminRoute ? '/admin/login' : '/police/login', request.url));
    }

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000';
      
      // Verify via the lightweight endpoint
      const verifyRes = await fetch(apiUrl + '/api/v1/auth/verify', {
        headers: {
          Cookie: `sv_session=${sessionCookie.value}`
        }
      });

      if (!verifyRes.ok) {
        const response = NextResponse.redirect(new URL(isAdminRoute ? '/admin/login' : '/police/login', request.url));
        response.cookies.delete('sv_session');
        return response;
      }

      const data = await verifyRes.json();

      if (!data.authenticated) {
        // Invalid session or token
        const response = NextResponse.redirect(new URL(isAdminRoute ? '/admin/login' : '/police/login', request.url));
        response.cookies.delete('sv_session');
        return response;
      }

      // Check role authorization
      if (isAdminRoute && data.role !== 'admin') {
        return NextResponse.redirect(new URL('/police/dashboard', request.url)); // Cross-role redirect
      }

      if (isPoliceRoute && data.role !== 'police') {
        return NextResponse.redirect(new URL('/admin/dashboard', request.url)); // Cross-role redirect
      }

      // Enforce status-based routing for Police
      if (isPoliceRoute) {
        if (data.status === 'pending' || data.status === 'restored') {
          if (pathname !== '/police/pending') {
            return NextResponse.redirect(new URL('/police/pending', request.url));
          }
          return NextResponse.next();
        }
        
        if (data.status === 'rejected' || data.status === 'suspended') {
          if (pathname !== '/police/rejected') {
            return NextResponse.redirect(new URL('/police/rejected', request.url));
          }
          return NextResponse.next();
        }

        // Active users shouldn't be on the pending/rejected pages
        if (data.status === 'active' && (pathname === '/police/rejected' || pathname === '/police/pending')) {
          return NextResponse.redirect(new URL('/police/dashboard', request.url));
        }
      }

      // For admin, ensure account is active
      if (isAdminRoute && data.status !== 'active') {
         const response = NextResponse.redirect(new URL('/admin/login', request.url));
         response.cookies.delete('sv_session');
         return response;
      }

      // Allow access
      return NextResponse.next();
    } catch (error) {
      console.error('[Middleware] Auth verify error:', error);
      // Fail-secure: block access if backend is unreachable
      const response = NextResponse.redirect(new URL(isAdminRoute ? '/admin/login' : '/police/login', request.url));
      response.cookies.delete('sv_session');
      return response;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/police/:path*'],
};
