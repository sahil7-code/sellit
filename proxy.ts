import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

// In Next.js 16 this file is called proxy.ts.
// (Older tutorials call it middleware.ts and export `middleware` instead.)
export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  // Run on every page, but skip static files and images so they load fast.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
