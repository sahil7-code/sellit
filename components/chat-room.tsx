"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  deleteMessage,
  markConversationRead,
  sendMessage,
  startChatWithMessage,
} from "@/app/inbox/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Textarea } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { DELETED_MESSAGE_TEXT, MAX_MESSAGE_LENGTH, type Message } from "@/lib/chat";

type Props = {
  // null means the chat does not exist yet. The buyer's first message creates it.
  conversationId: string | null;
  itemId: string;
  currentUserId: string;
  initialMessages: Message[];
};

// The live chat view: message list + send box.
// Messages arrive in real time through Supabase Realtime (a subscription to
// new rows in the messages table for this conversation). Deletes arrive as
// UPDATE events, so the other person sees the placeholder immediately.
export default function ChatRoom({
  conversationId,
  itemId,
  currentUserId,
  initialMessages,
}: Props) {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const isNewChat = conversationId === null;

  // The scrollable message area. We keep it pinned to the newest message.
  const listRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const stickToBottomRef = useRef(true);

  function scrollToBottom(behavior: ScrollBehavior) {
    // scrollIntoView can throw in odd browser states; the scrollTop fallback
    // keeps the chat usable.
    try {
      bottomRef.current?.scrollIntoView({ behavior, block: "end" });
    } catch {
      const list = listRef.current;
      if (list) list.scrollTop = list.scrollHeight;
    }
  }

  function handleScroll() {
    const list = listRef.current;
    if (!list) return;
    // If the user is close to the bottom, keep auto-scrolling for new messages.
    // If they scrolled up to read older messages, leave them where they are.
    const distanceFromBottom = list.scrollHeight - list.scrollTop - list.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 80;
  }

  // Opened the chat: mark it read and jump to the latest message.
  // A new (not yet saved) chat has nothing to mark.
  useEffect(() => {
    if (conversationId) {
      void markConversationRead(conversationId);
    }
    scrollToBottom("auto");
  }, [conversationId]);

  // When a new message appears, scroll down only if the user was already near
  // the bottom (or just sent a message themselves).
  useEffect(() => {
    if (stickToBottomRef.current) {
      scrollToBottom("smooth");
    }
  }, [messages.length]);

  // Real-time updates: listen for new messages and for soft deletes.
  useEffect(() => {
    if (!conversationId) return;

    const supabase = createClient();

    const channel = supabase
      .channel(`conversation-${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const incoming = payload.new as Message;
          const saved: Message = {
            ...incoming,
            deleted_at: incoming.deleted_at ?? null,
          };

          // The sender already added their own message from the server response.
          // This check stops the same message showing up twice.
          setMessages((current) => {
            if (current.some((message) => message.id === saved.id)) {
              return current;
            }
            return [...current, saved];
          });

          // A message from the other person arrived while this page is open,
          // so mark the conversation as read.
          if (saved.sender_id !== currentUserId) {
            void markConversationRead(conversationId);
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const updated = payload.new as { id: string; deleted_at: string | null };

          // We only use the update to hide a deleted message. Never replace the
          // local body from a realtime event.
          if (!updated.deleted_at) return;

          setMessages((current) =>
            current.map((message) =>
              message.id === updated.id
                ? { ...message, body: "", deleted_at: updated.deleted_at }
                : message
            )
          );
        }
      )
      .subscribe();

    // Clean up the subscription when leaving the page.
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [conversationId, currentUserId]);

  function handleSend() {
    const body = draft.trim();
    if (!body || pending) return;

    setError(null);
    stickToBottomRef.current = true;

    startTransition(async () => {
      // No conversation yet: the database function creates it together with
      // this first message, then redirects to the normal chat page.
      if (!conversationId) {
        const result = await startChatWithMessage(itemId, body);
        if (result.error) {
          setError(result.error);
        }
        return;
      }

      const result = await sendMessage(conversationId, body);

      if (result.error) {
        setError(result.error);
        return;
      }

      // Add the saved message right away. The realtime event may also arrive;
      // the id check above makes sure it is not shown twice.
      if (result.message) {
        setMessages((current) => {
          if (current.some((message) => message.id === result.message!.id)) {
            return current;
          }
          return [...current, result.message!];
        });
      }

      setDraft("");
    });
  }

  async function handleDelete(message: Message) {
    if (deletingId) return;

    const confirmed = window.confirm("Delete this message? This cannot be undone.");
    if (!confirmed) return;

    setError(null);
    setDeletingId(message.id);

    try {
      const result = await deleteMessage(message.id);

      if (result.error) {
        setError(result.error);
        return;
      }

      // Hide it locally right away. The realtime UPDATE does the same for
      // the other person (and for our other open tabs).
      const deletedAt = result.deletedAt ?? new Date().toISOString();
      setMessages((current) =>
        current.map((item) =>
          item.id === message.id ? { ...item, body: "", deleted_at: deletedAt } : item
        )
      );
    } catch {
      setError("Could not delete the message. Please try again.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="mt-6 flex min-h-0 flex-1 flex-col">
      <div
        ref={listRef}
        onScroll={handleScroll}
        className="min-h-[40vh] flex-1 overflow-y-auto border-2 border-line bg-surface p-3 sm:p-4"
        aria-label="Messages"
        aria-live="polite"
      >
        {messages.length === 0 ? (
          <div className="flex min-h-[36vh] flex-col items-center justify-center px-4 text-center">
            <p className="font-display text-subhead uppercase">No messages yet</p>
            <p className="mt-2 max-w-xs text-small text-muted">
              {isNewChat
                ? "Send the first message to start the chat. Ask about the item, price, or where to meet."
                : "Say hi and ask about the item, price, or where to meet on campus."}
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {messages.map((message) => {
              const mine = message.sender_id === currentUserId;
              const deleted = Boolean(message.deleted_at);

              return (
                <li
                  key={message.id}
                  className={cn("flex", mine ? "justify-end" : "justify-start")}
                >
                  <div
                    className={cn(
                      "max-w-[85%] border-2 px-3 py-2 sm:max-w-[75%]",
                      mine
                        ? "border-ink bg-ink text-page"
                        : "border-line-medium bg-page text-ink"
                    )}
                    // A deleted message cannot be copied, even though the
                    // database still stores the original row for audit/history.
                    onCopy={deleted ? (event) => event.preventDefault() : undefined}
                  >
                    {deleted ? (
                      <p
                        className={cn(
                          "select-none text-small leading-relaxed",
                          mine ? "text-page/70" : "text-muted"
                        )}
                      >
                        {DELETED_MESSAGE_TEXT}
                      </p>
                    ) : (
                      <p className="whitespace-pre-wrap break-words text-small leading-relaxed">
                        {message.body}
                      </p>
                    )}

                    <div
                      className={cn(
                        "mt-2 flex items-center gap-3",
                        mine ? "justify-end" : "justify-start"
                      )}
                    >
                      <p
                        className={cn(
                          "font-mono text-[11px] leading-none",
                          mine ? "text-page/70" : "text-muted"
                        )}
                      >
                        {formatMessageTime(message.created_at)}
                        {mine ? " · You" : ""}
                      </p>

                      {mine && !deleted && (
                        <button
                          type="button"
                          aria-label="Delete this message"
                          onClick={() => handleDelete(message)}
                          disabled={deletingId === message.id}
                          className="min-h-11 shrink-0 font-sans text-[11px] font-bold uppercase tracking-button text-page/70 underline decoration-2 underline-offset-4 transition-colors hover:text-page focus-visible:shadow-focus focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          {deletingId === message.id ? "Deleting…" : "Delete"}
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        className="mt-4 border-t-2 border-line pt-4"
        onSubmit={(event) => {
          event.preventDefault();
          handleSend();
        }}
      >
        <label htmlFor="chat-message" className="sr-only">
          Message
        </label>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Textarea
            id="chat-message"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Write a message…"
            maxLength={MAX_MESSAGE_LENGTH}
            rows={3}
            className="min-h-24 sm:min-h-0"
            onKeyDown={(event) => {
              // Enter sends; Shift+Enter makes a new line.
              // isComposing avoids sending while the user is still choosing a
              // character with a phone/IME keyboard.
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                handleSend();
              }
            }}
          />
          <Button
            type="submit"
            disabled={pending || draft.trim().length === 0}
            className="w-full sm:w-auto sm:shrink-0"
          >
            {pending ? "Sending…" : "Send"}
          </Button>
        </div>

        <div className="mt-2 flex items-start justify-between gap-3">
          <p className="text-caption text-muted">
            Meet in a public place on campus. Don&apos;t pay in advance.
          </p>
          <p className="shrink-0 font-mono text-caption text-faint">
            {draft.length}/{MAX_MESSAGE_LENGTH}
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-3 border-2 border-accent bg-danger-soft px-3 py-2 text-small text-accent-strong"
          >
            {error}
          </p>
        )}
      </form>
    </div>
  );
}

function formatMessageTime(value: string) {
  return new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}
