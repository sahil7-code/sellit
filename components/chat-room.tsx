"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { markConversationRead, sendMessage } from "@/app/inbox/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Textarea } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { MAX_MESSAGE_LENGTH, type Message } from "@/lib/chat";

type Props = {
  conversationId: string;
  currentUserId: string;
  initialMessages: Message[];
};

// The live chat view: message list + send box.
// Messages arrive in real time through Supabase Realtime (a subscription to
// new rows in the messages table for this conversation).
export default function ChatRoom({ conversationId, currentUserId, initialMessages }: Props) {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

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
  useEffect(() => {
    void markConversationRead(conversationId);
    scrollToBottom("auto");
  }, [conversationId]);

  // When a new message appears, scroll down only if the user was already near
  // the bottom (or just sent a message themselves).
  useEffect(() => {
    if (stickToBottomRef.current) {
      scrollToBottom("smooth");
    }
  }, [messages.length]);

  // Real-time updates: listen for new messages in this conversation.
  useEffect(() => {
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

          // The sender already added their own message from the server response.
          // This check stops the same message showing up twice.
          setMessages((current) => {
            if (current.some((message) => message.id === incoming.id)) {
              return current;
            }
            return [...current, incoming];
          });

          // A message from the other person arrived while this page is open,
          // so mark the conversation as read.
          if (incoming.sender_id !== currentUserId) {
            void markConversationRead(conversationId);
          }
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
              Say hi and ask about the item, price, or where to meet on campus.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {messages.map((message) => {
              const mine = message.sender_id === currentUserId;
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
                  >
                    <p className="whitespace-pre-wrap break-words text-small leading-relaxed">
                      {message.body}
                    </p>
                    <p
                      className={cn(
                        "mt-2 font-mono text-[11px] leading-none",
                        mine ? "text-page/70" : "text-muted"
                      )}
                    >
                      {formatMessageTime(message.created_at)}
                      {mine ? " · You" : ""}
                    </p>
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
              if (event.key === "Enter" && !event.shiftKey) {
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
            Price and meetup details belong here. No online payments.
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
