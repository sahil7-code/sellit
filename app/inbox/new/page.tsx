import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import ChatRoom from "@/components/chat-room";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusChip } from "@/components/ui/chip";
import { createClient } from "@/lib/supabase/server";
import { formatPrice, type Item } from "@/lib/items";

export const metadata: Metadata = {
  title: "New chat",
};

type ItemWithSeller = Item & { profiles: { full_name: string } | null };

// The buyer lands here from "Chat with seller" on an item page.
// Nothing is saved yet: the conversation is created together with the first
// message (see startChatWithMessage in app/inbox/actions.ts).
export default function NewChatPage({
  searchParams,
}: {
  searchParams: Promise<{ item?: string | string[] | undefined }>;
}) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-6 sm:py-8">
      {/* Reading searchParams must happen inside <Suspense>, because Next.js
          keeps the shell static and streams the item in. */}
      <Suspense fallback={<NewChatSkeleton />}>
        <NewChat searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function NewChat({
  searchParams,
}: {
  searchParams: Promise<{ item?: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const itemId = Array.isArray(params.item) ? params.item[0] : params.item;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  if (!itemId) {
    return (
      <>
        <Link
          href="/buy"
          className="text-caption font-bold uppercase tracking-button text-muted underline decoration-2 underline-offset-4 hover:text-ink focus-visible:shadow-focus focus-visible:outline-none"
        >
          ← Back to items
        </Link>

        <div className="mt-6 border-2 border-dashed border-line-medium p-8 text-center">
          <p className="font-display text-subhead uppercase">Choose an item first</p>
          <p className="mx-auto mt-2 max-w-sm text-small text-muted">
            Open an item and tap “Chat with seller” to start a chat.
          </p>
          <LinkButton href="/buy" className="mt-4">
            Browse items
          </LinkButton>
        </div>
      </>
    );
  }

  // Items are public, so this read works for any logged-in user.
  const { data } = await supabase
    .from("items")
    .select("*, profiles (full_name)")
    .eq("id", itemId)
    .maybeSingle();

  if (!data) {
    notFound();
  }

  const item = data as ItemWithSeller;

  // The seller cannot chat with themselves. Send them back to their listing.
  if (item.seller_id === user.id) {
    redirect(`/buy/${item.id}`);
  }

  // One conversation per buyer per item. If it already exists, just open it.
  const { data: existing } = await supabase
    .from("conversations")
    .select("id")
    .eq("item_id", item.id)
    .eq("buyer_id", user.id)
    .maybeSingle();

  if (existing) {
    redirect(`/inbox/${existing.id}`);
  }

  const sellerName = item.profiles?.full_name?.trim() || "A student";

  return (
    <>
      <Link
        href={`/buy/${item.id}`}
        className="text-caption font-bold uppercase tracking-button text-muted underline decoration-2 underline-offset-4 hover:text-ink focus-visible:shadow-focus focus-visible:outline-none"
      >
        ← Back to item
      </Link>

      <p className="mt-4 text-overline font-bold uppercase tracking-button text-muted">
        New chat
      </p>

      <Card padding="sm" className="mt-2">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 gap-3">
            <div className="size-16 shrink-0 overflow-hidden border-2 border-line bg-surface">
              {item.image_urls?.[0] ? (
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

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-overline font-bold uppercase tracking-button text-muted">
                  Seller: {sellerName}
                </p>
                {item.status === "sold" ? (
                  <StatusChip tone="danger">Sold</StatusChip>
                ) : (
                  <StatusChip tone="success">Available</StatusChip>
                )}
              </div>

              <h1 className="mt-1 truncate font-display text-subhead uppercase">
                <Link
                  href={`/buy/${item.id}`}
                  className="underline decoration-2 underline-offset-4 hover:bg-surface-raised focus-visible:shadow-focus focus-visible:outline-none"
                >
                  {item.title}
                </Link>
              </h1>
              <p className="mt-1 font-mono text-code font-bold text-ink">
                {formatPrice(Number(item.price))}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-2 sm:items-end">
            <LinkButton href={`/buy/${item.id}`} variant="secondary" size="sm">
              View item
            </LinkButton>
          </div>
        </div>
      </Card>

      {item.status === "sold" ? (
        <div className="mt-6 border-2 border-line-medium bg-surface p-4">
          <p className="text-body font-bold">This item has been sold.</p>
          <p className="mt-1 text-small text-muted">
            It is no longer available, so a new chat cannot be started. Other students may be
            selling something similar.
          </p>
          <LinkButton href="/buy" variant="secondary" size="sm" className="mt-3">
            Browse items
          </LinkButton>
        </div>
      ) : (
        <>
          <p className="mt-3 text-caption text-muted">
            You are chatting as the buyer. The chat is saved when you send your first message.
          </p>

          <ChatRoom
            conversationId={null}
            itemId={item.id}
            currentUserId={user.id}
            initialMessages={[]}
          />
        </>
      )}
    </>
  );
}

function NewChatSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="h-4 w-28 animate-pulse bg-surface" />
      <div className="mt-4 h-24 animate-pulse border-2 border-line bg-surface" />
      <div className="mt-6 h-[40vh] animate-pulse border-2 border-line bg-surface" />
      <div className="mt-4 h-24 animate-pulse border-2 border-line bg-surface" />
    </div>
  );
}
