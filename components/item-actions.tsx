"use client";

import { useState, useTransition } from "react";
import { deleteItem, markAsSold } from "@/app/my-listings/actions";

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

  const buttonClass =
    "inline-flex h-9 items-center justify-center rounded-lg border px-3 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {!isSold && (
        <button
          type="button"
          onClick={handleMarkSold}
          disabled={pending}
          className={`${buttonClass} border-emerald-300 text-emerald-800 hover:bg-emerald-50`}
        >
          Mark as sold
        </button>
      )}

      <button
        type="button"
        onClick={handleDelete}
        disabled={pending}
        className={`${buttonClass} border-red-200 text-red-700 hover:bg-red-50`}
      >
        {pending ? "Working…" : "Delete"}
      </button>

      {error && <span className="text-sm text-red-700">{error}</span>}
    </div>
  );
}
