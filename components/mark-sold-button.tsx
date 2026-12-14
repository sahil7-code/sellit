"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { markAsSold } from "@/app/my-listings/actions";
import { Button } from "@/components/ui/button";

// Seller-only "Mark as sold" button used on the chat page.
// It uses the same server action as the My listings page.
export default function MarkSoldButton({ itemId }: { itemId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleClick() {
    if (!window.confirm("Mark this item as sold? It will disappear from the feed.")) {
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await markAsSold(itemId);
      if (result.error) {
        setError(result.error);
        return;
      }
      // Refresh the page so the Sold chip appears and this button goes away.
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <Button type="button" variant="secondary" size="sm" onClick={handleClick} disabled={pending}>
        {pending ? "Saving…" : "Mark as sold"}
      </Button>
      {error && <p className="text-caption text-accent-strong">{error}</p>}
    </div>
  );
}
