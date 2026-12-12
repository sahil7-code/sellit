import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Buy · Sell It",
};

// Placeholder page so the Buy button works from day one.
// The real feed (search, category and price filters) arrives in Phase 3.
export default function BuyPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Browse items</h1>
      <p className="mt-1 text-sm text-zinc-600">
        Items posted by students in your college will show up here.
      </p>

      <div className="mt-6 rounded-2xl border border-dashed border-zinc-300 bg-white p-6 text-sm text-zinc-600">
        No items yet. Listings appear here once people start selling.
      </div>

      <Link
        href="/sell"
        className="mt-6 inline-flex h-11 items-center justify-center rounded-lg bg-emerald-600 px-4 font-medium text-white transition-colors hover:bg-emerald-700"
      >
        Sell an item
      </Link>
    </div>
  );
}
