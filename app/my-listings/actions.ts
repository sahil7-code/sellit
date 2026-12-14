"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { removePhotos } from "@/lib/supabase/storage";
import {
  isOwnPhotoUrl,
  MAX_PHOTOS,
  validateItem,
  type ActionResult,
  type ItemWithPhotos,
} from "@/lib/items";

// Server Actions for the "My listings" page: edit, mark as sold, delete.
// All three check the logged-in user, filter the query by seller_id, and use
// Row Level Security as a second line of defence.

export async function updateItem(
  itemId: string,
  draft: ItemWithPhotos
): Promise<ActionResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Please log in again." };
  }

  const imageUrls = Array.isArray(draft.imageUrls)
    ? draft.imageUrls.filter((value): value is string => typeof value === "string")
    : [];

  const result = validateItem(draft, imageUrls.length);
  if (!result.ok) {
    return { error: result.error };
  }

  if (imageUrls.length > MAX_PHOTOS) {
    return { error: `You can add up to ${MAX_PHOTOS} photos.` };
  }

  const { url } = getSupabaseEnv();
  if (imageUrls.some((photo) => !isOwnPhotoUrl(photo, url, user.id))) {
    return { error: "One of the photos could not be verified. Please add it again." };
  }

  // Read the old photos first, so we know which ones the user removed.
  // The seller_id filter means someone else's listing is never loaded.
  const { data: existing, error: readError } = await supabase
    .from("items")
    .select("id, image_urls")
    .eq("id", itemId)
    .eq("seller_id", user.id)
    .maybeSingle();

  if (readError || !existing) {
    return { error: "This listing could not be found." };
  }

  // `select("id")` returns the rows that were actually changed. An empty array
  // means no row matched (not your item, or it is gone), so do not report
  // success and do not touch the photos.
  const { data: updated, error } = await supabase
    .from("items")
    .update({
      ...result.values,
      image_urls: imageUrls,
    })
    .eq("id", itemId)
    .eq("seller_id", user.id)
    .select("id");

  if (error || !updated || updated.length === 0) {
    if (error) console.error("Could not update item:", error.message);
    return { error: error ? "Could not save the changes. Please try again." : "This listing could not be found." };
  }

  // Delete the photos that are no longer part of the listing.
  const oldPhotos = (existing.image_urls ?? []) as string[];
  const removedPhotos = oldPhotos.filter((photo) => !imageUrls.includes(photo));
  await removePhotos(supabase, removedPhotos);

  revalidatePath("/my-listings");
  revalidatePath("/buy");
  revalidatePath("/inbox");
  redirect("/my-listings");
}

export async function markAsSold(itemId: string): Promise<ActionResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Please log in again." };
  }

  const { data, error } = await supabase
    .from("items")
    .update({ status: "sold" })
    .eq("id", itemId)
    .eq("seller_id", user.id)
    .select("id");

  // No row updated = not your item (Row Level Security) or it is gone.
  if (error || !data || data.length === 0) {
    if (error) console.error("Could not mark item as sold:", error.message);
    return { error: error ? "Could not update the listing. Please try again." : "This listing could not be found." };
  }

  revalidatePath("/my-listings");
  revalidatePath("/buy");
  revalidatePath("/inbox");
  return { error: null };
}

export async function deleteItem(itemId: string): Promise<ActionResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Please log in again." };
  }

  // Read the photos first so they can be removed from Storage too.
  // Filtering by seller_id makes sure this only ever reads your own listing.
  const { data: existing } = await supabase
    .from("items")
    .select("image_urls")
    .eq("id", itemId)
    .eq("seller_id", user.id)
    .maybeSingle();

  const { data, error } = await supabase
    .from("items")
    .delete()
    .eq("id", itemId)
    .eq("seller_id", user.id)
    .select("id");

  // No row deleted = not your item (Row Level Security) or it is already gone.
  if (error || !data || data.length === 0) {
    if (error) console.error("Could not delete item:", error.message);
    return { error: error ? "Could not delete the listing. Please try again." : "This listing could not be found." };
  }

  await removePhotos(supabase, (existing?.image_urls ?? []) as string[]);

  revalidatePath("/my-listings");
  revalidatePath("/buy");
  return { error: null };
}
