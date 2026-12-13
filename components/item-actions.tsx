"use client";

import { useState, useTransition } from "react";
import { deleteItem, markAsSold } from "@/app/my-listings/actions";
import { Button } from "@/components/ui/button";

// Edit / Mark as sold / Delete buttons for one listing.
// This is a Client Component only because it needs a confirm dialog and a
// pending state. The real work happens in the Server Actions.
export default function ItemActions({ itemId, isSold }: { itemId: string; isSold: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleMarkSold() {
    if (!window.confirm("Mark this item as sold? It will disappear from the feed.")) {
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await markAsSold(itemId);
      if (result.error) setError(result.error);
    });
  }

  function handleDelete() {
    if (!window.confirm("Delete this listing and its photos? This cannot be undone.")) {
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await deleteItem(itemId);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {!isSold && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={handleMarkSold}
          disabled={pending}
        >
          Mark as sold
        </Button>
      )}

      <Button
        type="button"
        variant="danger"
        size="sm"
        onClick={handleDelete}
        disabled={pending}
      >
        {pending ? "Working…" : "Delete"}
      </Button>

      {error && <span className="text-caption text-accent-strong">{error}</span>}
    </div>
  );
}
