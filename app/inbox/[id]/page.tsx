import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import ChatRoom from "@/components/chat-room";
import MarkSoldButton from "@/components/mark-sold-button";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusChip } from "@/components/ui/chip";
import { createClient } from "@/lib/supabase/server";
import { formatPrice } from "@/lib/items";
import { one, otherPersonName, type ConversationRow, type Message } from "@/lib/chat";

export const metadata: Metadata = {
  title: "Chat",
};

// One conversation page. The id comes from the URL: /inbox/<conversation-id>.
// Protected by proxy.ts and by the auth check below.
export default function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-6 sm:py-8">
      <Suspense fallback={<ChatSkeleton />}>
        <Conversation params={params} />
      </Suspense>
    </div>
  );
}

async function Conversation({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Load the conversation with the item and both people's names.
  // RLS means a user can only read a conversation they belong to.
  const { data } = await supabase
    .from("conversations")
    .select(
      `
      id,
      item_id,
      buyer_id,
      seller_id,
      created_at,
      buyer_last_read_at,
      seller_last_read_at,
      items ( id, title, status, price, image_urls, seller_id ),
      buyer:profiles!conversations_buyer_id_fkey ( full_name ),
      seller:profiles!conversations_seller_id_fkey ( full_name )
    `
    )
    .eq("id", id)
    .maybeSingle();

  if (!data) {
    notFound();
  }

  const conversation = data as unknown as ConversationRow;
  const item = one(conversation.items);

  if (!item) {
    notFound();
  }

  // Load the messages in order (oldest first) so the chat reads naturally.
  const { data: messageData } = await supabase
    .from("messages")
    .select("id, conversation_id, sender_id, body, created_at, deleted_at")
    .eq("conversation_id", conversation.id)
    .order("created_at", { ascending: true })
    .limit(200);

  // For a deleted message we never send the original text to the browser.
  // The chat shows "This message was deleted" instead.
  const messages = ((messageData ?? []) as Message[]).map((message) =>
    message.deleted_at ? { ...message, body: "" } : message
  );
  const isSeller = user.id === conversation.seller_id;
  const otherName = otherPersonName(conversation, user.id);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Link
        href="/inbox"
        className="text-caption font-bold uppercase tracking-button text-muted underline decoration-2 underline-offset-4 hover:text-ink focus-visible:shadow-focus focus-visible:outline-none"
      >
        ← Back to inbox
      </Link>

      <Card padding="sm" className="mt-4">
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
                  {isSeller ? "Buyer" : "Seller"}: {otherName}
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
            {isSeller && item.status === "available" && <MarkSoldButton itemId={item.id} />}
            <LinkButton href={`/buy/${item.id}`} variant="secondary" size="sm">
              View item
            </LinkButton>
          </div>
        </div>
      </Card>

      <p className="mt-3 text-caption text-muted">
        You are chatting as {isSeller ? "the seller" : "the buyer"}. Agree on a price and a safe
        public meetup spot on campus.
      </p>

      <ChatRoom
        conversationId={conversation.id}
        itemId={item.id}
        currentUserId={user.id}
        initialMessages={messages}
      />
    </div>
  );
}

function ChatSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="h-4 w-28 animate-pulse bg-surface" />
      <div className="mt-4 h-28 animate-pulse border-2 border-line bg-surface" />
      <div className="mt-6 h-[40vh] animate-pulse border-2 border-line bg-surface" />
      <div className="mt-4 h-24 animate-pulse border-2 border-line bg-surface" />
    </div>
  );
}
