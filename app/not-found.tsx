import type { Metadata } from "next";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Not found · Sell It",
};

// Shown for deleted items and any other address that does not exist.
// This replaces the plain browser default with the magazine-style layout.
export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-16 sm:py-20">
      <p className="text-overline font-bold uppercase tracking-button text-muted">
        404
      </p>
      <h1 className="mt-2 font-display text-headline uppercase">
        Page not found
      </h1>
      <p className="mt-2 max-w-md text-small text-muted">
        That page does not exist, or the item was removed by its seller.
      </p>
      <LinkButton href="/buy" className="mt-6">
        Browse items
      </LinkButton>
    </div>
  );
}
