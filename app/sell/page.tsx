import type { Metadata } from "next";
import Link from "next/link";
import ItemForm from "@/components/item-form";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Sell · Sell It",
};

// This page is protected by proxy.ts: a visitor who is not logged in is
// redirected to /login before this page can render.
export default function SellPage() {
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-headline uppercase">Sell an item</h1>
        <Link
          href="/my-listings"
          className="text-caption font-bold uppercase tracking-button underline decoration-2 underline-offset-4 hover:bg-surface-raised focus-visible:shadow-focus focus-visible:outline-none"
        >
          My listings
        </Link>
      </div>
      <p className="mt-2 text-small text-muted">
        A clear title, an honest description and real photos sell fastest.
      </p>

      <Card className="mt-6">
        <ItemForm mode="create" />
      </Card>
    </div>
  );
}
