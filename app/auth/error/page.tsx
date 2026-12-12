import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Link expired · Sell It",
};

// The user lands here when a confirmation link is invalid, expired
// or has already been used.
export default function AuthErrorPage() {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-10 sm:py-16">
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold tracking-tight">That link didn&apos;t work</h1>
        <p className="mt-2 text-sm text-zinc-600">
          The confirmation link is invalid, has expired or has already been used.
          Open the link in the same browser you signed up in, then try logging in.
          If that still fails, sign up again to get a fresh link.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <Link
            href="/login"
            className="inline-flex h-11 items-center justify-center rounded-lg bg-emerald-600 px-4 font-medium text-white transition-colors hover:bg-emerald-700"
          >
            Go to log in
          </Link>
          <Link
            href="/signup"
            className="inline-flex h-11 items-center justify-center rounded-lg border border-zinc-300 px-4 font-medium text-zinc-700 transition-colors hover:bg-zinc-100"
          >
            Sign up again
          </Link>
        </div>
      </div>
    </div>
  );
}
