import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import ItemActions from "@/components/item-actions";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusChip } from "@/components/ui/chip";
import { createClient } from "@/lib/supabase/server";
import { formatPrice, type Item } from "@/lib/items";

export const metadata: Metadata = {
  title: "My listings · Sell It",
};

// This page is protected by proxy.ts as well, but we check again here
// because every page must protect itself (never rely on one layer).
export default function MyListingsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-headline uppercase">My listings</h1>
        <LinkButton href="/sell" size="md" className="shrink-0">
          + New listing
        </LinkButton>
      </div>
      <p className="mt-2 text-small text-muted">
        Edit a listing, mark it sold, or delete it. Sold items stay here but
        disappear from the Buy page.
      </p>

      {/* Reading the login cookie must happen inside <Suspense>, because
          Next.js keeps the rest of the page static. */}
      <Suspense fallback={<ListSkeleton />}>
        <MyListings />
      </Suspense>
    </div>
  );
}

async function MyListings() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  // Filtering by seller_id is what keeps this list to the current user.
  // It also lets sold items show up here, which is what we want.
  const { data, error } = await supabase
    .from("items")
    .select("*")
    .eq("seller_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return (
      <p className="mt-6 border-2 border-accent bg-danger-soft px-4 py-3 text-small text-accent-strong">
        Could not load your listings: {error.message}
      </p>
    );
  }

  const items = (data ?? []) as Item[];

  if (items.length === 0) {
    return (
      <div className="mt-6 border-2 border-dashed border-line-medium p-6 text-center">
        <p className="text-body font-bold">You have not listed anything yet.</p>
        <p className="mt-1 text-small text-muted">
          Your items will show up here, so you can edit or remove them later.
        </p>
        <LinkButton href="/sell" variant="secondary" className="mt-4">
          Sell your first item
        </LinkButton>
      </div>
    );
  }

  return (
    <ul className="mt-6 flex flex-col gap-4">
      {items.map((item) => (
        <li key={item.id}>
          <Card padding="sm">
            <div className="flex gap-4">
              <div className="relative size-24 shrink-0 overflow-hidden border-2 border-line bg-surface">
                {item.image_urls?.[0] ? (
                  // A plain <img> loads the public Storage URL straight from the
                  // browser. next/image would send it through Next.js's image
                  // optimizer, which refuses these hosts on networks that resolve
                  // them to NAT64 (IPv4-in-IPv6) addresses.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.image_urls[0]}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="flex h-full items-center justify-center text-caption text-faint">
                    No photo
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="truncate text-body font-bold">{item.title}</h2>
                  <StatusChip tone={item.status === "sold" ? "danger" : "success"}>
                    {item.status === "sold" ? "Sold" : "Available"}
                  </StatusChip>
                </div>

                <p className="mt-1 font-mono text-code font-bold text-ink">
                  {formatPrice(Number(item.price))}
                  {item.negotiable && (
                    <span className="ml-2 font-sans text-caption font-normal text-muted">
                      Negotiable
                    </span>
                  )}
                </p>

                <p className="mt-1 text-caption text-muted">
                  {item.category} · {item.condition} ·{" "}
                  {new Date(item.created_at).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                  })}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t-2 border-line pt-3">
              <LinkButton
                href={`/my-listings/${item.id}/edit`}
                variant="secondary"
                size="sm"
              >
                Edit
              </LinkButton>
              <ItemActions itemId={item.id} isSold={item.status === "sold"} />
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}

// Shown while the list streams in.
function ListSkeleton() {
  return (
    <div className="mt-6 flex flex-col gap-4">
      {[0, 1].map((index) => (
        <div
          key={index}
          className="h-32 animate-pulse border-2 border-line bg-surface"
        />
      ))}
    </div>
  );
}
