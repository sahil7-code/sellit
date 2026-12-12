import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// This Route Handler is where the link in the confirmation email lands.
// Supabase projects can send that link in two shapes, so we handle both:
//
// 1. ?code=...        Default email template ({{ .ConfirmationURL }}).
//                     The browser client started a PKCE login at signup, so
//                     we swap the one-time code for a session.
// 2. ?token_hash=...  Custom email template ({{ .TokenHash }}).
//                     We verify the token directly.
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const supabase = await createClient();
  let loggedIn = false;

  if (code) {
    // Note: the code can only be exchanged in the same browser that started
    // the signup (the PKCE verifier is stored in a cookie there).
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    loggedIn = !error;
  } else if (tokenHash && type) {
    // Verifying a token hash has no such restriction, so it also works when
    // the email is opened on another device.
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    loggedIn = !error;
  }

  if (!loggedIn) {
    // The link was invalid, expired or already used.
    return NextResponse.redirect(new URL("/auth/error", request.url));
  }

  // Success: the session cookie is now set, so /sell will let them in.
  return NextResponse.redirect(new URL("/sell", request.url));
}
