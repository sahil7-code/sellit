"use client";

import { useState, useTransition } from "react";
import { startConversation } from "@/app/inbox/actions";
import { Button } from "@/components/ui/button";

// The "Chat with seller" button on an item page.
// It finds or creates the conversation, then the server action redirects to it.
export default function ChatWithSellerButton({ itemId }: { itemId: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleClick() {
    setError(null);
    startTransition(async () => {
      const result = await startConversation(itemId);
      // On success the server action redirects, so we only get here on error.
      if (result?.error) {
        setError(result.error);
      }
    });
  }

  return (
    <div>
      <Button type="button" onClick={handleClick} disabled={pending} className="w-full">
        {pending ? "Opening chat…" : "Chat with seller"}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-small text-accent-strong">
          {error}
        </p>
      )}
    </div>
  );
}
