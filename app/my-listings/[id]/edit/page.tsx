import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import ItemForm from "@/components/item-form";
import { createClient } from "@/lib/supabase/server";
import type { Item } from "@/lib/items";

export const metadata: Metadata = {
  title: "Edit listing · Sell It",
};

// Edit one of your own listings. The id comes from the URL.
// In Next.js 16 `params` is a Promise. We pass it into <Suspense> and await
// it inside, which is what Cache Components expects on dynamic routes.
export default function EditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-10">
      <Link href="/my-listings" className="text-sm text-zinc-500 hover:underline">
        ← Back to my listings
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">Edit listing</h1>

      <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-zinc-100" />}>
          <EditForm params={params} />
        </Suspense>
      </div>
    </div>
  );
}

async function EditForm({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  // Only the seller may open the edit form. Row Level Security lets any
  // visitor read *available* items (that is how the Buy feed works), so
  // filtering by id alone would also find someone else's item. Filtering by
  // seller_id too means another user's item is simply "not found".
  const { data } = await supabase
    .from("items")
    .select("*")
    .eq("id", id)
    .eq("seller_id", user.id)
    .maybeSingle();

  if (!data) {
    notFound();
  }

  return <ItemForm mode="edit" item={data as Item} />;
}
