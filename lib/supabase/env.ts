// Reads the two public Supabase values from .env.local.
// If they are missing, we throw a clear error instead of a confusing crash.
// (Both values are safe to expose in the browser. Never put your
// service_role / secret key here.)
export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error(
      "Missing Supabase environment variables. " +
        "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local, then restart the dev server."
    );
  }

  return { url, key };
}
