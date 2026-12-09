import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { CONSENT_POLICY_VERSION } from '@/lib/constants'
import { getDonorVerification } from '@/lib/donor-cards'
import { resolvePostLoginDestination, resolveProfileRole } from '@/lib/roles'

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
  const isAuthEntryRoute = pathname === '/login' || pathname === '/signup'

  if (!user) {
    if (isAdminRoute) {
      return redirectWithCookies(new URL('/admin/login', request.url), response)
    }
    if (isDonorProtectedRoute) {
      return redirectWithCookies(new URL('/login', request.url), response)
    }
    return response
  }

  if (isAuthEntryRoute || isAdminLogin) {
    const [{ data: profile }, { data: consentRecord }, { data: activeCard }] =
      await Promise.all([
        supabase
          .from('profiles')
          .select('role, verification_status, verification_grace_until')
          .eq('id', user.id)
          .maybeSingle(),
        supabase
          .from('consent_records')
          .select('id')
          .eq('user_id', user.id)
          .eq('policy_version', CONSENT_POLICY_VERSION)
          .maybeSingle(),
        supabase
          .from('donor_cards')
          .select('status, expires_on, verified_until')
          .eq('donor_id', user.id)
          .is('superseded_at', null)
          .maybeSingle(),
      ])

    const role = resolveProfileRole(profile)
    const verification = getDonorVerification(profile, activeCard ?? null)
    const destination = resolvePostLoginDestination({
      role,
      hasConsent: Boolean(consentRecord),
      hasActiveCard: verification.hasActiveCard,
      isGraceActive: verification.isGraceActive,
    })
    return redirectWithCookies(new URL(destination, request.url), response)
  }

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|opengraph-image.png|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
