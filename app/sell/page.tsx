import type { Metadata } from "next";
import Link from "next/link";
import ItemForm from "@/components/item-form";

export const metadata: Metadata = {
  title: "Sell · Sell It",
};

// This page is protected by proxy.ts: a visitor who is not logged in is
// redirected to /login before this page can render.
export default function SellPage() {
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-10">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Sell an item</h1>
        <Link href="/my-listings" className="text-sm font-medium text-emerald-700 hover:underline">
          My listings
        </Link>
      </div>
      <p className="mt-1 text-sm text-zinc-600">
        A clear title, an honest description and real photos sell fastest.
      </p>

      <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <ItemForm mode="create" />
      </div>
    </div>
  );
}
