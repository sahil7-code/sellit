import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusChip } from "@/components/ui/chip";
import { createClient } from "@/lib/supabase/server";
import {
  DELETED_MESSAGE_TEXT,
  isConversationUnread,
  one,
  otherPersonName,
  type ConversationRow,
  type Message,
} from "@/lib/chat";

export const metadata: Metadata = {
  title: "Inbox",
};

// Lists every conversation the logged-in user is part of.
// Protected by proxy.ts and by the auth check below.
export default function InboxPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:py-12">
      <h1 className="font-display text-headline uppercase">Inbox</h1>
      <p className="mt-2 text-small text-muted">
        Your chats about items. Price and meetup details stay in the chat.
      </p>

      <Suspense fallback={<InboxSkeleton />}>
        <InboxList />
      </Suspense>
    </div>
  );
}

async function InboxList() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Load conversations where I am the buyer or the seller.
  // We also pull the item, both names, and only the latest message.
  const { data, error } = await supabase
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
      seller:profiles!conversations_seller_id_fkey ( full_name ),
      messages!inner ( id, conversation_id, sender_id, body, created_at, deleted_at )
    `
    )
    .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
    .order("created_at", { foreignTable: "messages", ascending: false })
    .limit(1, { foreignTable: "messages" });

  if (error) {
    console.error("Could not load inbox:", error.message);
    return (
      <p
        role="alert"
        className="mt-6 border-2 border-accent bg-danger-soft px-4 py-3 text-small text-accent-strong"
      >
        Could not load your inbox right now. Please refresh and try again.
      </p>
    );
  }

  const conversations = ((data ?? []) as ConversationRow[]).slice().sort((a, b) => {
    const aTime = oneMessage(a)?.created_at ?? a.created_at;
    const bTime = oneMessage(b)?.created_at ?? b.created_at;
    return new Date(bTime).getTime() - new Date(aTime).getTime();
  });

  if (conversations.length === 0) {
    return (
      <div className="mt-8 border-2 border-dashed border-line-medium p-8 text-center">
        <p className="font-display text-subhead uppercase">No conversations yet</p>
        <p className="mx-auto mt-2 max-w-sm text-small text-muted">
          When you chat with a seller about an item, it will show up here.
        </p>
        <LinkButton href="/buy" className="mt-4">
          Browse items
        </LinkButton>
      </div>
    );
  }

  return (
    <ul className="mt-6 flex flex-col gap-3">
      {conversations.map((conversation) => {
        const item = one(conversation.items);
        const lastMessage = oneMessage(conversation);
        const unread = isConversationUnread(conversation, user.id, lastMessage);
        const otherName = otherPersonName(conversation, user.id);
        const time = lastMessage?.created_at ?? conversation.created_at;

        return (
          <li key={conversation.id}>
            <Link
              href={`/inbox/${conversation.id}`}
              className="block focus-visible:shadow-focus focus-visible:outline-none"
            >
              <Card padding="none" interactive className="overflow-hidden">
                <div className="flex gap-3 p-3 sm:gap-4 sm:p-4">
                  <div className="size-16 shrink-0 overflow-hidden border-2 border-line bg-surface sm:size-20">
                    {item?.image_urls?.[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.image_urls[0]}
                        alt={item?.title ?? "Item"}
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
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          {unread && (
                            <span
                              aria-label="Unread"
                              className="mt-0.5 inline-block size-2 shrink-0 bg-ink"
                            />
                          )}
                          <p className={unread ? "truncate text-body font-bold" : "truncate text-body font-bold"}>
                            {item?.title ?? "Item"}
                          </p>
                        </div>
                        <p className="mt-0.5 truncate text-caption text-muted">
                          {user.id === conversation.buyer_id ? "Seller" : "Buyer"}: {otherName}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <p className="font-mono text-[11px] leading-none text-muted">
                          {formatInboxTime(time)}
                        </p>
                        {item?.status === "sold" && <StatusChip tone="danger">Sold</StatusChip>}
                      </div>
                    </div>

                    <p
                      className={cnText(
                        "mt-2 truncate text-small",
                        unread ? "text-ink" : "text-muted"
                      )}
                    >
                      {lastMessage
                        ? lastMessage.deleted_at
                          ? DELETED_MESSAGE_TEXT
                          : `${lastMessage.sender_id === user.id ? "You: " : ""}${lastMessage.body}`
                        : "No messages yet. Say hi."}
                    </p>
                  </div>
                </div>
              </Card>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function oneMessage(conversation: ConversationRow): Message | null {
  const value = conversation.messages;
  if (!value || value.length === 0) return null;
  return value[0];
}

function cnText(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function formatInboxTime(value: string) {
  const date = new Date(value);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return date.toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

function InboxSkeleton() {
  return (
    <div className="mt-6 flex flex-col gap-3" aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <div key={index} className="h-24 animate-pulse border-2 border-line bg-surface" />
      ))}
    </div>
  );
}
