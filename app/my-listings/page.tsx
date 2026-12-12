import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import ItemActions from "@/components/item-actions";
import { createClient } from "@/lib/supabase/server";
import { formatPrice, type Item } from "@/lib/items";

export const metadata: Metadata = {
  title: "My listings · Sell It",
};

// This page is protected by proxy.ts as well, but we check again here
// because every page must protect itself (never rely on one layer).
export default function MyListingsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">My listings</h1>
        <Link
          href="/sell"
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-emerald-600 px-4 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
        >
          + New listing
        </Link>
      </div>
      <p className="mt-1 text-sm text-zinc-600">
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

  // Row Level Security also allows sold items here, because they belong
  // to this user.
  const { data, error } = await supabase
    .from("items")
    .select("*")
    .eq("seller_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return (
      <p className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
        Could not load your listings: {error.message}
      </p>
    );
  }

  const items = (data ?? []) as Item[];

  if (items.length === 0) {
    return (
      <div className="mt-6 rounded-2xl border border-dashed border-zinc-300 bg-white p-6 text-center">
        <p className="font-medium">You have not listed anything yet.</p>
        <p className="mt-1 text-sm text-zinc-600">
          Your items will show up here, so you can edit or remove them later.
        </p>
        <Link
          href="/sell"
          className="mt-4 inline-flex h-10 items-center justify-center rounded-lg border border-zinc-300 px-4 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-100"
        >
          Sell your first item
        </Link>
      </div>
    );
  }

  return (
    <ul className="mt-6 flex flex-col gap-4">
      {items.map((item) => (
        <li key={item.id} className="rounded-2xl border border-zinc-200 bg-white p-4">
          <div className="flex gap-4">
            <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-zinc-100">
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
                <span className="flex h-full items-center justify-center text-xs text-zinc-400">
                  No photo
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <h2 className="truncate font-medium">{item.title}</h2>
                <span
                  className={
                    item.status === "sold"
                      ? "shrink-0 rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-700"
                      : "shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800"
                  }
                >
                  {item.status === "sold" ? "Sold" : "Available"}
                </span>
              </div>

              <p className="mt-1 text-sm font-semibold text-emerald-700">
                {formatPrice(Number(item.price))}
                {item.negotiable && (
                  <span className="ml-2 text-xs font-normal text-zinc-500">Negotiable</span>
                )}
              </p>

              <p className="mt-1 text-xs text-zinc-500">
                {item.category} · {item.condition} ·{" "}
                {new Date(item.created_at).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                })}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3">
            <Link
              href={`/my-listings/${item.id}/edit`}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-zinc-300 px-3 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-100"
            >
              Edit
            </Link>
            <ItemActions itemId={item.id} isSold={item.status === "sold"} />
          </div>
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
          className="h-32 animate-pulse rounded-2xl border border-zinc-200 bg-white"
        />
      ))}
    </div>
  );
}
