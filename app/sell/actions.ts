"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import {
  isOwnPhotoUrl,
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

  const result = validateItem(draft, draft.imageUrls.length);
  if (!result.ok) {
    return { error: result.error };
  }

  // Every photo must be in this user's own upload folder.
  const { url } = getSupabaseEnv();
  if (draft.imageUrls.some((photo) => !isOwnPhotoUrl(photo, url, user.id))) {
    return { error: "One of the photos could not be verified. Please add it again." };
  }

  const { error } = await supabase.from("items").insert({
    seller_id: user.id,
    ...result.values,
    image_urls: draft.imageUrls,
    status: "available",
  });

  if (error) {
    return { error: `Could not save the listing: ${error.message}` };
  }

  // Refresh the pages that show this data, then go to "My listings".
  revalidatePath("/my-listings");
  revalidatePath("/buy");
  redirect("/my-listings");
}
