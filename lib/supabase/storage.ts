import type { SupabaseClient } from "@supabase/supabase-js";
import { PHOTO_BUCKET, photoPathFromUrl } from "@/lib/items";

// Deletes photos from the item-photos bucket. Storage row-level security still
// applies, so a user can only delete files inside their own folder.
// Called when a listing is deleted, or when an edit removes a photo.
export async function removePhotos(supabase: SupabaseClient, urls: string[]) {
  const paths = urls
    .map((url) => photoPathFromUrl(url))
    .filter((path): path is string => path !== null);

  if (paths.length === 0) return;

  const { error } = await supabase.storage.from(PHOTO_BUCKET).remove(paths);
  if (error) {
    // The listing change already succeeded, so do not fail the whole action
    // just because cleanup failed. Log it for the developer instead.
    console.error("Could not delete photos:", error.message);
  }
}
