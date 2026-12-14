// Shared chat types and small helpers.
// Keeping these in one place means the inbox, chat page and actions all agree
// on the same shapes and rules.

import type { ItemStatus } from "@/lib/items";

export const MAX_MESSAGE_LENGTH = 2000;

// Shown instead of a deleted message's text.
export const DELETED_MESSAGE_TEXT = "This message was deleted";

// One row from the messages table.
// deleted_at is null for normal messages. When it holds a timestamp the
// message was soft-deleted: the body is never shown again, but the row stays
// so the other person still sees that something was sent.
export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  deleted_at: string | null;
};

export type Person = { full_name: string | null } | null;

export type ConversationItem = {
  id: string;
  title: string;
  status: ItemStatus;
  price: number;
  image_urls: string[];
  seller_id: string;
};

// The joined row the inbox and chat page read.
export type ConversationRow = {
  id: string;
  item_id: string;
  buyer_id: string;
  seller_id: string;
  created_at: string;
  buyer_last_read_at: string | null;
  seller_last_read_at: string | null;
  items: ConversationItem | ConversationItem[] | null;
  buyer: Person | Person[];
  seller: Person | Person[];
  messages?: Message[] | null;
};

// Supabase joins can come back as an object or a one-item array depending on
// the relationship. This helper accepts either.
export function one<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

// The name to show for "the other person" in this conversation.
export function otherPersonName(conversation: ConversationRow, userId: string) {
  const person = one(userId === conversation.buyer_id ? conversation.seller : conversation.buyer);
  const name = person?.full_name?.trim();
  return name || "A student";
}

// The timestamp of when this user last opened the conversation.
export function myLastReadAt(conversation: ConversationRow, userId: string) {
  return userId === conversation.buyer_id
    ? conversation.buyer_last_read_at
    : conversation.seller_last_read_at;
}

// Unread = there is a last message, it was sent by the other person, and it is
// newer than when I last opened this chat (or I never opened it).
export function isConversationUnread(
  conversation: ConversationRow,
  userId: string,
  lastMessage: Message | null
) {
  if (!lastMessage) return false;
  // A deleted message is not new information, so it never shows a red dot.
  if (lastMessage.deleted_at) return false;
  if (lastMessage.sender_id === userId) return false;

  const lastRead = myLastReadAt(conversation, userId);
  if (!lastRead) return true;

  return new Date(lastMessage.created_at).getTime() > new Date(lastRead).getTime();
}

// Checks the message text before we touch the database.
export function validateMessageBody(body: string) {
  const trimmed = body.trim();
  if (trimmed.length < 1) {
    return { ok: false as const, error: "Write a message first." };
  }
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    return {
      ok: false as const,
      error: `Messages can be at most ${MAX_MESSAGE_LENGTH} characters.`,
    };
  }
  return { ok: true as const, value: trimmed };
}
