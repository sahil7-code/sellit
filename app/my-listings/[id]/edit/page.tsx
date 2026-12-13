import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import ItemForm from "@/components/item-form";
import { Card } from "@/components/ui/card";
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
    <div className="mx-auto w-full max-w-xl px-4 py-12">
      <Link
        href="/my-listings"
        className="text-caption font-bold uppercase tracking-button text-muted underline decoration-2 underline-offset-4 hover:text-ink focus-visible:shadow-focus focus-visible:outline-none"
      >
        ← Back to my listings
      </Link>
      <h1 className="mt-3 font-display text-headline uppercase">Edit listing</h1>

      <Card className="mt-6">
        <Suspense
          fallback={<div className="h-96 animate-pulse border-2 border-line bg-surface" />}
        >
          <EditForm params={params} />
        </Suspense>
      </Card>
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
  // visitor read items (including sold ones, so old links still show a Sold
  // page), so filtering by id alone would also find someone else's item.
  // Filtering by seller_id too means another user's item is "not found".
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
