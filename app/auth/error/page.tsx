import type { Metadata } from "next";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Link expired · Sell It",
};

// The user lands here when a confirmation link is invalid, expired
// or has already been used.
export default function AuthErrorPage() {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-12 sm:py-16">
      <Card>
        <p className="text-overline font-bold uppercase text-muted">Email link</p>
        <h1 className="mt-2 font-display text-subhead uppercase">
          That link didn&apos;t work
        </h1>
        <p className="mt-2 text-small text-muted">
          The confirmation link is invalid, has expired or has already been used.
          Open the link in the same browser you signed up in, then try logging in.
          If that still fails, sign up again to get a fresh link.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <LinkButton href="/login" className="w-full">
            Try logging in
          </LinkButton>
          <LinkButton href="/" variant="secondary" className="w-full">
            Back to home
          </LinkButton>
        </div>
      </Card>
    </div>
  );
}
