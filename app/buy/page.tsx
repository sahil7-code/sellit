import type { Metadata } from "next";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Buy · Sell It",
};

// Placeholder page so the Buy button works from day one.
// The real feed (search, category and price filters) arrives in Phase 3.
export default function BuyPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12">
      <h1 className="font-display text-headline uppercase">Browse items</h1>
      <p className="mt-2 text-small text-muted">
        Items posted by students in your college will show up here.
      </p>

      <div className="mt-6 border-2 border-dashed border-line-medium p-6 text-small text-muted">
        No items yet. Listings appear here once people start selling.
      </div>

      <LinkButton href="/sell" className="mt-6">
        Sell an item
      </LinkButton>
    </div>
  );
}
