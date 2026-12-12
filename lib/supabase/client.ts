"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseEnv } from "./env";

// Browser-side Supabase client. Use this inside "use client" components,
// e.g. the login form, the signup form and the logout button.
// createBrowserClient keeps a single client in memory, so calling this
// function many times is fine.
export function createClient() {
  const { url, key } = getSupabaseEnv();
  return createBrowserClient(url, key);
}
