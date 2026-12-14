"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { MAX_MESSAGES_PER_MINUTE, MESSAGE_RATE_LIMIT_MESSAGE } from "@/lib/limits";
import { validateMessageBody, type Message } from "@/lib/chat";

export type StartChatResult = { error: string | null };
export type SendMessageResult = { error: string | null; message?: Message };
export type DeleteMessageResult = { error: string | null; deletedAt?: string };

// Turns the database function's error codes into friendly text.
function startChatErrorMessage(rawMessage: string | undefined) {
  const message = rawMessage ?? "";
  if (message.includes("ITEM_NOT_AVAILABLE")) {
    return "This item has been sold, so a new chat cannot be started.";
  }
  if (message.includes("OWN_ITEM")) {
    return "You cannot chat about your own listing.";
  }
  if (message.includes("ITEM_NOT_FOUND")) {
    return "This item could not be found.";
  }
  if (message.includes("MESSAGE_RATE_LIMIT")) {
    return MESSAGE_RATE_LIMIT_MESSAGE;
  }
  if (message.includes("EMPTY_MESSAGE")) {
    return "Write a message first.";
  }
  return "Could not start the chat. Please try again.";
}

// Called from the "new chat" screen when the buyer sends their first message.
// One database function creates the conversation and the message together, so
// a conversation can never exist without a message. It then redirects to the
// normal chat page.
export async function startChatWithMessage(
  itemId: string,
  body: string
): Promise<StartChatResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const check = validateMessageBody(body);
  if (!check.ok) {
    return { error: check.error };
  }

  const { data, error } = await supabase.rpc("start_conversation", {
    p_item_id: itemId,
    p_body: check.value,
  });

  if (error || typeof data !== "string") {
    console.error("Could not start conversation:", error?.message);
    return { error: startChatErrorMessage(error?.message) };
  }

  // The inbox will show this chat from now on.
  revalidatePath("/inbox");
  redirect(`/inbox/${data}`);
}

// Sends one message in a conversation the current user belongs to.
export async function sendMessage(
  conversationId: string,
  body: string
): Promise<SendMessageResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Please log in again." };
  }

  const check = validateMessageBody(body);
  if (!check.ok) {
    return { error: check.error };
  }

  // Make sure this user is actually part of the conversation before inserting.
  const { data: conversation } = await supabase
    .from("conversations")
    .select("id, buyer_id, seller_id")
    .eq("id", conversationId)
    .maybeSingle();

  const isParticipant =
    conversation &&
    (conversation.buyer_id === user.id || conversation.seller_id === user.id);

  if (!isParticipant) {
    return { error: "This conversation could not be found." };
  }

  // Abuse limit: max 30 messages per rolling minute.
  const since = new Date(Date.now() - 60 * 1000).toISOString();
  const { count, error: countError } = await supabase
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("sender_id", user.id)
    .gte("created_at", since);

  if (countError) {
    console.error("Could not check message rate limit:", countError.message);
    return { error: "Could not send the message. Please try again." };
  }
  if ((count ?? 0) >= MAX_MESSAGES_PER_MINUTE) {
    return { error: MESSAGE_RATE_LIMIT_MESSAGE };
  }

  const { data: message, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: user.id,
      body: check.value,
    })
    .select("id, conversation_id, sender_id, body, created_at, deleted_at")
    .single();

  if (error || !message) {
    if (error?.message.includes("MESSAGE_RATE_LIMIT")) {
      return { error: MESSAGE_RATE_LIMIT_MESSAGE };
    }
    console.error("Could not send message:", error?.message);
    return { error: "Could not send the message. Please try again." };
  }

  // Mark this conversation as read for the sender too, since they just saw it.
  const readColumn =
    conversation.buyer_id === user.id ? "buyer_last_read_at" : "seller_last_read_at";
  await supabase
    .from("conversations")
    .update({ [readColumn]: new Date().toISOString() })
    .eq("id", conversationId);

  // Refresh the inbox list (last message / unread). Do not revalidate the
  // chat page itself, because the chat room keeps live state on the client.
  revalidatePath("/inbox");
  return { error: null, message: message as Message };
}

// Marks a conversation as read for the current user.
// Called when the chat page opens and when a new message arrives in real time.
export async function markConversationRead(
  conversationId: string
): Promise<{ error: string | null }> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Not logged in." };
  }

  const { data: conversation } = await supabase
    .from("conversations")
    .select("id, buyer_id, seller_id")
    .eq("id", conversationId)
    .maybeSingle();

  if (!conversation) {
    return { error: "Conversation not found." };
  }

  const column =
    conversation.buyer_id === user.id
      ? "buyer_last_read_at"
      : conversation.seller_id === user.id
        ? "seller_last_read_at"
        : null;

  // Not a participant: do nothing.
  if (!column) {
    return { error: "Not allowed." };
  }

  await supabase
    .from("conversations")
    .update({ [column]: new Date().toISOString() })
    .eq("id", conversationId);

  // Inbox shows the unread dot, so refresh it.
  revalidatePath("/inbox");
  return { error: null };
}

// Soft-deletes one of your own messages.
// The database only lets the sender do this, and it only stores a timestamp:
// the message text itself can never be changed.
export async function deleteMessage(messageId: string): Promise<DeleteMessageResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Please log in again." };
  }

  // Read the message first so we can give a clear error for someone else's.
  const { data: message, error: loadError } = await supabase
    .from("messages")
    .select("id, sender_id, deleted_at")
    .eq("id", messageId)
    .maybeSingle();

  if (loadError) {
    console.error("Could not load message before deleting:", loadError.message);
    return { error: "Could not delete the message. Please try again." };
  }

  if (!message) {
    return { error: "This message could not be found." };
  }
  if (message.sender_id !== user.id) {
    return { error: "You can only delete your own messages." };
  }

  // Already deleted (for example a double click): nothing left to do.
  if (message.deleted_at) {
    return { error: null, deletedAt: message.deleted_at };
  }

  const deletedAt = new Date().toISOString();

  // Only the sender can update it, and only while it is not deleted yet.
  // A database trigger also blocks changing any other column.
  const { error } = await supabase
    .from("messages")
    .update({ deleted_at: deletedAt })
    .eq("id", messageId)
    .eq("sender_id", user.id)
    .is("deleted_at", null);

  if (error) {
    // A race between two tabs can make the second delete hit the trigger.
    // Treat that as success because the message is already gone.
    if (error.message.includes("MESSAGE_ALREADY_DELETED")) {
      return { error: null, deletedAt };
    }
    console.error("Could not delete message:", error.message);
    return { error: "Could not delete the message. Please try again." };
  }

  // The inbox preview and unread dot may change.
  revalidatePath("/inbox");
  return { error: null, deletedAt };
}
