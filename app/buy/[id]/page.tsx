import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import ItemGallery from "@/components/item-gallery";
import ReportListing from "@/components/report-listing";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip, StatusChip } from "@/components/ui/chip";
import { cn } from "@/components/ui/cn";
import { createClient } from "@/lib/supabase/server";
import { formatPrice, type Item } from "@/lib/items";

// An item plus the seller name that comes from the profiles table.
type ItemWithSeller = Item & { profiles: { full_name: string } | null };

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();

  const { data } = await supabase
    .from("items")
    .select("title, description, price, category, status")
    .eq("id", id)
    .maybeSingle();

  if (!data) {
    return {
      title: "Item not found",
      description: "This listing is not available.",
    };
  }

  const descriptionText = String(data.description ?? "").trim().replace(/\s+/g, " ");
  const snippet = descriptionText.length > 120
    ? `${descriptionText.slice(0, 117)}...`
    : descriptionText;
  const details = `${data.category} · ${formatPrice(Number(data.price))}`;
  const description = snippet ? `${details} — ${snippet}` : details;

  return {
    title: data.status === "sold" ? `${data.title} (Sold)` : data.title,
    description,
  };
}

// Public item page. The id comes from the URL: /buy/<item-id>.
export default function ItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-12">
      <Link
        href="/buy"
        className="text-caption font-bold uppercase tracking-button text-muted underline decoration-2 underline-offset-4 hover:text-ink focus-visible:shadow-focus focus-visible:outline-none"
      >
        ← Back to items
      </Link>

      {/* params and the database read happen inside <Suspense>, which is what
          Cache Components expects. The back link stays static. */}
      <Suspense fallback={<DetailSkeleton />}>
        <ItemDetail params={params} />
      </Suspense>
    </div>
  );
}

async function ItemDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  // Deliberately no status filter: a sold item must still open so we can show
  // the "Sold" message instead of the chat button.
  // profiles(full_name) uses the seller_id -> profiles.id foreign key.
  const { data } = await supabase
    .from("items")
    .select("*, profiles (full_name)")
    .eq("id", id)
    .maybeSingle();

  if (!data) {
    // Deleted item or a mistyped link.
    notFound();
  }

  const item = data as ItemWithSeller;

  // Used only to know whether the viewer is the seller.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isSold = item.status === "sold";
  const isOwner = user?.id === item.seller_id;
  const sellerName = item.profiles?.full_name?.trim() || "A student";
  const description = item.description.trim();
  const listedOn = new Date(item.created_at).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:items-start">
      <ItemGallery images={item.image_urls ?? []} title={item.title} />

      <div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-overline font-bold uppercase tracking-button text-muted">
            {item.category}
          </p>
          {isSold ? (
            <StatusChip tone="danger">Sold</StatusChip>
          ) : (
            <StatusChip tone="success">Available</StatusChip>
          )}
        </div>

        {/* DESIGN.md: the price is a headline, set in Archivo Black. */}
        <p className="mt-3 font-display text-headline uppercase">
          {formatPrice(Number(item.price))}
        </p>
        <h1 className="mt-1 font-display text-subhead uppercase">{item.title}</h1>

        <div className="mt-3 flex flex-wrap gap-2">
          <Chip>{item.condition}</Chip>
          {item.negotiable && <Chip tone="ink">Negotiable</Chip>}
        </div>

        <section className="mt-6">
          <h2 className="text-overline font-bold uppercase tracking-button text-muted">
            Description
          </h2>
          <p
            className={cn(
              "mt-2 whitespace-pre-line text-body",
              description ? "text-ink" : "text-muted"
            )}
          >
            {description || "No description added."}
          </p>
        </section>

        <Card padding="sm" className="mt-6">
          <p className="text-overline font-bold uppercase tracking-button text-muted">
            Seller
          </p>
          <p className="mt-1 text-body font-bold">{sellerName}</p>
          <p className="mt-1 text-caption text-muted">Listed {listedOn}</p>
        </Card>

        {isSold ? (
          // Sold: no chat button, just a clear message and a way to keep looking.
          <div className="mt-6 border-2 border-line-medium bg-surface p-4">
            <p className="text-body font-bold">This item has been sold.</p>
            <p className="mt-1 text-small text-muted">
              It is no longer available, but other students may be selling
              something similar.
            </p>
            <LinkButton
              href="/buy"
              variant="secondary"
              size="sm"
              className="mt-3"
            >
              Browse items
            </LinkButton>
          </div>
        ) : isOwner ? (
          // The database blocks conversations where buyer and seller are the
          // same person, so the owner gets an edit link instead of chat.
          <div className="mt-6 border-2 border-line-medium bg-surface p-4">
            <p className="text-body font-bold">This is your listing.</p>
            <p className="mt-1 text-small text-muted">
              You cannot chat with yourself. Edit the item from your listings.
            </p>
            <LinkButton
              href={`/my-listings/${item.id}/edit`}
              variant="secondary"
              size="sm"
              className="mt-3"
            >
              Edit listing
            </LinkButton>
          </div>
        ) : (
          <div className="mt-6">
            {/* Opening this page does not create a conversation. The chat is
                saved only when the buyer sends the first message. */}
            <LinkButton href={`/inbox/new?item=${item.id}`} className="w-full">
              Chat with seller
            </LinkButton>
            <p className="mt-2 text-center text-caption text-muted">
              Ask about the item, agree on a price and meet on campus.
            </p>
          </div>
        )}

        {!isOwner && <ReportListing itemId={item.id} isLoggedIn={Boolean(user)} />}
      </div>
    </div>
  );
}

// Shown while the item is fetched.
function DetailSkeleton() {
  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-2" aria-hidden="true">
      <div className="aspect-[4/3] w-full animate-pulse border-2 border-line bg-surface" />
      <div className="flex flex-col gap-3">
        <div className="h-3 w-24 animate-pulse bg-surface" />
        <div className="h-10 w-36 animate-pulse bg-surface" />
        <div className="h-7 w-3/4 animate-pulse bg-surface" />
        <div className="h-20 w-full animate-pulse bg-surface" />
        <div className="h-16 w-full animate-pulse bg-surface" />
      </div>
    </div>
  );
}
