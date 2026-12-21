import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { UNDETERMINED_ROLE_ERROR } from '@/lib/roles'
import { resolveAccountContext } from '@/lib/session'

function redirectWithCookies(url: URL, sourceResponse: NextResponse) {
  const redirectResponse = NextResponse.redirect(url)
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie)
  })
  return redirectResponse
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseAnonKey) {
    return response
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({
          request: {
            headers: request.headers,
          },
        })
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        )
      },
    },
  })

  // Refresh session and verify user with Supabase Auth server (never trust getSession alone).
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl
  const isAdminLogin = pathname === '/admin/login'
  const isAdminRoute = pathname.startsWith('/admin') && !isAdminLogin
  const isDonorProtectedRoute =
    pathname.startsWith('/dashboard') || pathname.startsWith('/onboarding')
  const isAuthEntryRoute =
    pathname === '/login' ||
    pathname === '/signup' ||
    pathname === '/signup/non-donor'

  if (!user) {
    if (isAdminRoute) {
      return redirectWithCookies(new URL('/admin/login', request.url), response)
    }
    if (isDonorProtectedRoute) {
      return redirectWithCookies(new URL('/login', request.url), response)
    }
    return response
  }

  if (isAuthEntryRoute || isAdminLogin || isDonorProtectedRoute) {
    const ctx = await resolveAccountContext(supabase, user, { checkMfa: true })

    // Coarse donor-route guard: admins never land on /onboarding or /dashboard.
    if (isDonorProtectedRoute) {
      if (ctx.role === 'admin' && ctx.destination) {
        return redirectWithCookies(new URL(ctx.destination, request.url), response)
      }
      if (ctx.role === null) {
        const errUrl = new URL('/login', request.url)
        errUrl.searchParams.set('error', UNDETERMINED_ROLE_ERROR)
        return redirectWithCookies(errUrl, response)
      }
      return response
    }

    // Auth entry routes (/login, /signup, /admin/login): forward resolved users home;
    // if role cannot be determined, keep /login accessible without redirecting to /onboarding.
    if (ctx.destination) {
      return redirectWithCookies(new URL(ctx.destination, request.url), response)
    }
  }

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|opengraph-image.png|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
