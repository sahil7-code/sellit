import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { getSupabaseEnv } from "./env";

// Server-side Supabase client. Use this in Server Components, Server Actions
// and Route Handlers (for example app/auth/confirm/route.ts).
// Always create a new client for each request.
export async function createClient() {
  // Why this line exists:
  // The Supabase auth library reads the current time (Date.now()) to check
  // whether the saved login has expired. With Cache Components, Next.js
  // sometimes tries to do that while prerendering a page, and time reads are
  // not allowed there, so the page fails with
  //   "Next.js encountered the unstable value Date.now() while prerendering".
  // io() tells Next.js: stop prerendering, the code after this needs a real
  // request. In Server Actions and Route Handlers it resolves immediately,
  // so it is harmless everywhere.
  await io();

  const cookieStore = await cookies();
  const { url, key } = getSupabaseEnv();

  return createServerClient(url, key, {
    cookies: {
      // Read all auth cookies sent with the request.
      getAll() {
        return cookieStore.getAll();
      },
      // Write refreshed auth cookies back to the browser.
      // The second argument holds cache headers, which we ignore here:
      // proxy.ts sets them on every response.
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components cannot write cookies. That is fine:
          // proxy.ts refreshes the session on every request instead.
        }
      },
    },
  });
}
