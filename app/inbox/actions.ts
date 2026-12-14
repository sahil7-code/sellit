"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { validateMessageBody, type Message } from "@/lib/chat";

export type StartConversationResult = { error: string | null };
export type SendMessageResult = { error: string | null; message?: Message };

// Called when the buyer clicks "Chat with seller".
// It finds the existing conversation for this buyer + item, or creates one,
// then redirects to the chat page.
export async function startConversation(itemId: string): Promise<StartConversationResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    // The button is only shown on a public page, so send the user to log in.
    redirect("/login");
  }

  // Load the item so we know the real seller and whether it is still available.
  const { data: item } = await supabase
    .from("items")
    .select("id, seller_id, status")
    .eq("id", itemId)
    .maybeSingle();

  if (!item) {
    return { error: "This item could not be found." };
  }
  if (item.seller_id === user.id) {
    return { error: "You cannot chat about your own listing." };
  }
  if (item.status !== "available") {
    return { error: "This item has been sold, so a new chat cannot be started." };
  }

  // One conversation per buyer per item: reuse it if it already exists.
  const { data: existing } = await supabase
    .from("conversations")
    .select("id")
    .eq("item_id", itemId)
    .eq("buyer_id", user.id)
    .maybeSingle();

  if (existing) {
    redirect(`/inbox/${existing.id}`);
  }

  // Create the conversation. RLS also checks that the buyer/seller/item match.
  const { data: created, error } = await supabase
    .from("conversations")
    .insert({
      item_id: itemId,
      buyer_id: user.id,
      seller_id: item.seller_id,
    })
    .select("id")
    .single();

  if (error || !created) {
    // A double click can race and hit the unique constraint. If that happens,
    // just open the conversation that already exists.
    if (error?.code === "23505") {
      const { data: raced } = await supabase
        .from("conversations")
        .select("id")
        .eq("item_id", itemId)
        .eq("buyer_id", user.id)
        .maybeSingle();

      if (raced) {
        redirect(`/inbox/${raced.id}`);
      }
    }

    return { error: "Could not start the chat. Please try again." };
  }

  revalidatePath("/inbox");
  redirect(`/inbox/${created.id}`);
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

  const { data: message, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: user.id,
      body: check.value,
    })
    .select("id, conversation_id, sender_id, body, created_at")
    .single();

  if (error || !message) {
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
