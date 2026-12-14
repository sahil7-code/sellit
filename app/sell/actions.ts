"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { ITEM_POST_LIMIT_MESSAGE, MAX_ITEMS_PER_DAY } from "@/lib/limits";
import {
  isOwnPhotoUrl,
  MAX_PHOTOS,
  validateItem,
  type ActionResult,
  type ItemWithPhotos,
} from "@/lib/items";

// Server Action: creates a listing for the logged-in user.
// It runs on the server, so the checks here cannot be skipped from the
// browser. Row Level Security in Supabase is the second line of defence.
export async function createItem(draft: ItemWithPhotos): Promise<ActionResult> {
  const supabase = await createClient();

  // Never trust the page: check who is calling.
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

  // Every photo must be in this user's own upload folder.
  const { url } = getSupabaseEnv();
  if (imageUrls.some((photo) => !isOwnPhotoUrl(photo, url, user.id))) {
    return { error: "One of the photos could not be verified. Please add it again." };
  }

  // Abuse limit: max 10 new items per rolling 24 hours.
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count, error: countError } = await supabase
    .from("items")
    .select("id", { count: "exact", head: true })
    .eq("seller_id", user.id)
    .gte("created_at", since);

  if (countError) {
    console.error("Could not check item post limit:", countError.message);
    return { error: "Could not save the listing. Please try again." };
  }
  if ((count ?? 0) >= MAX_ITEMS_PER_DAY) {
    return { error: ITEM_POST_LIMIT_MESSAGE };
  }

  const { error } = await supabase.from("items").insert({
    seller_id: user.id,
    ...result.values,
    image_urls: imageUrls,
    status: "available",
  });

  if (error) {
    if (error.message.includes("ITEM_POST_LIMIT")) {
      return { error: ITEM_POST_LIMIT_MESSAGE };
    }
    console.error("Could not create item:", error.message);
    return { error: "Could not save the listing. Please try again." };
  }

  // Refresh the pages that show this data, then go to "My listings".
  revalidatePath("/my-listings");
  revalidatePath("/buy");
  redirect("/my-listings");
}
