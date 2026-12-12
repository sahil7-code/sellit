import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "./env";

// Pages that require a logged-in user.
// Add more paths here later (e.g. "/inbox").
const PROTECTED_PREFIXES = ["/sell", "/my-listings"];

// Pages a logged-in user does not need to see.
const AUTH_PAGES = ["/login", "/signup"];

// Runs on every request (see proxy.ts). It does two jobs:
// 1. Refreshes the Supabase session cookie so users stay logged in.
// 2. Redirects people who are not logged in away from protected pages.
export async function updateSession(request: NextRequest) {
  const { url, key } = getSupabaseEnv();
  const path = request.nextUrl.pathname;

  // This response is rebuilt by setAll() whenever the cookies change.
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        // Pass refreshed cookies to the pages that are about to render.
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));

        supabaseResponse = NextResponse.next({ request });

        // Pass refreshed cookies to the browser.
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });

        // Stop CDNs from caching a response that carries a session.
        Object.entries(headers).forEach(([name, value]) => {
          supabaseResponse.headers.set(name, value);
        });
      },
    },
  });

  // getClaims() verifies the session token. Do not use getSession() here:
  // it trusts the cookie without checking it.
  const { data } = await supabase.auth.getClaims();
  const isLoggedIn = Boolean(data?.claims?.sub);

  // Not logged in and asking for a protected page? Send them to /login.
  if (!isLoggedIn && PROTECTED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
    return redirectWithCookies(request, "/login", supabaseResponse);
  }

  // Already logged in and visiting /login or /signup? Send them to /sell.
  if (isLoggedIn && AUTH_PAGES.includes(path)) {
    return redirectWithCookies(request, "/sell", supabaseResponse);
  }

  // IMPORTANT: always return the response that setAll() last built,
  // otherwise the browser and server cookies get out of sync.
  return supabaseResponse;
}

// Builds a redirect that still carries any refreshed session cookies and
// the no-cache headers, so the user is not logged out by the redirect.
function redirectWithCookies(
  request: NextRequest,
  pathname: string,
  supabaseResponse: NextResponse
) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";

  const response = NextResponse.redirect(url);

  supabaseResponse.cookies.getAll().forEach((cookie) => {
    response.cookies.set(cookie);
  });

  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = supabaseResponse.headers.get(header);
    if (value) {
      response.headers.set(header, value);
    }
  }

  return response;
}
