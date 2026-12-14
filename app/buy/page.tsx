import type { Metadata } from "next";
import { Suspense } from "react";
import BuyFilters from "@/components/buy-filters";
import ItemCard, { type ItemCardData } from "@/components/item-card";
import { LinkButton } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import {
  escapeLike,
  hasActiveFilters,
  parseBuyFilters,
  type BuyFilters as Filters,
  type BuySearchParams,
} from "@/lib/buy";

export const metadata: Metadata = {
  title: "Buy",
  description: "Browse second-hand items for sale by students on your campus.",
};

// The feed of items for sale. Anyone can browse, logged in or not.
// The filters (search, category, price) come from the URL, so a filtered
// page can be refreshed or shared.
export default function BuyPage({
  searchParams,
}: {
  searchParams: Promise<BuySearchParams>;
}) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:py-12">
      <h1 className="font-display text-headline uppercase">Browse items</h1>
      <p className="mt-2 text-small text-muted">
        Second-hand things from students in your college. Sold items are hidden
        automatically.
      </p>

      {/* Reading searchParams must happen inside <Suspense>, because Next.js
          keeps the heading static and streams the results in. */}
      <Suspense fallback={<FeedSkeleton />}>
        <Feed searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Feed({
  searchParams,
}: {
  searchParams: Promise<BuySearchParams>;
}) {
  const filters = parseBuyFilters(await searchParams);
  const supabase = await createClient();

  // Only available items are shown. This filter matters: RLS lets a seller
  // read their own sold items, so we cannot rely on RLS alone here.
  let query = supabase
    .from("items")
    .select("id, title, price, negotiable, category, condition, image_urls")
    .eq("status", "available")
    .order("created_at", { ascending: false });

  if (filters.q) {
    query = query.ilike("title", `%${escapeLike(filters.q)}%`);
  }
  if (filters.category) {
    query = query.eq("category", filters.category);
  }
  if (filters.min !== null) {
    query = query.gte("price", filters.min);
  }
  if (filters.max !== null) {
    query = query.lte("price", filters.max);
  }

  const { data, error } = await query;

  if (error) {
    console.error("Could not load buy feed:", error.message);
    return (
      <>
        <BuyFilters filters={filters} />
        <p
          role="alert"
          className="mt-6 border-2 border-accent bg-danger-soft px-4 py-3 text-small text-accent-strong"
        >
          Could not load items right now. Please refresh and try again.
        </p>
      </>
    );
  }

  const items = (data ?? []) as ItemCardData[];

  return (
    <>
      <BuyFilters filters={filters} />

      {items.length === 0 ? (
        <EmptyState filters={filters} />
      ) : (
        <>
          <div className="mt-6 flex items-baseline justify-between gap-3 border-b-2 border-ink pb-2">
            <p className="text-overline font-bold uppercase tracking-button text-ink">
              {items.length} {items.length === 1 ? "item" : "items"}
            </p>
            <p className="text-caption text-muted">Newest first</p>
          </div>

          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {items.map((item) => (
              <li key={item.id}>
                <ItemCard item={item} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

// Two different empty states: no results for these filters, or no items at all.
function EmptyState({ filters }: { filters: Filters }) {
  if (hasActiveFilters(filters)) {
    return (
      <div className="mt-6 border-2 border-dashed border-line-medium p-8 text-center">
        <p className="font-display text-subhead uppercase">No matching items</p>
        <p className="mx-auto mt-2 max-w-sm text-small text-muted">
          Try a shorter search, a different category, or a wider price range.
        </p>
        <LinkButton href="/buy" variant="secondary" className="mt-4">
          Clear filters
        </LinkButton>
      </div>
    );
  }

  return (
    <div className="mt-6 border-2 border-dashed border-line-medium p-8 text-center">
      <p className="font-display text-subhead uppercase">Nothing listed yet</p>
      <p className="mx-auto mt-2 max-w-sm text-small text-muted">
        No one has posted an item yet. Be the first to sell something.
      </p>
      <LinkButton href="/sell" className="mt-4">
        Sell an item
      </LinkButton>
    </div>
  );
}

// Shown while the results stream in. It copies the shape of the filter box
// and the card grid so the page does not jump around much.
function FeedSkeleton() {
  return (
    <div className="mt-6" aria-hidden="true">
      <div className="h-60 animate-pulse border-2 border-line bg-surface" />

      <div className="mt-4 h-3 w-16 animate-pulse bg-surface" />
      <div className="mt-2 flex gap-2">
        {[0, 1, 2, 3, 4].map((index) => (
          <div key={index} className="h-7 w-16 shrink-0 animate-pulse bg-surface" />
        ))}
      </div>

      <div className="mt-6 flex items-baseline justify-between gap-3 border-b-2 border-ink pb-2">
        <div className="h-3 w-16 animate-pulse bg-surface" />
        <div className="h-3 w-20 animate-pulse bg-surface" />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <div
            key={index}
            className="aspect-[3/4] animate-pulse border-2 border-line bg-surface"
          />
        ))}
      </div>
    </div>
  );
}
