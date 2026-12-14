// Everything about an item in one place: the dropdown choices, the TypeScript
// type, the validation, and small helpers shared by the form and the server
// actions. Keeping it in one file means the rules are written only once.

// Must match the CHECK constraints in supabase/schema.sql.
export const CATEGORIES: string[] = [
  "Books and Notes",
  "Electronics",
  "Cycles and Vehicles",
  "Hostel and Room Items",
  "Clothes and Accessories",
  "Sports and Fitness",
  "Stationery and Lab Items",
  "Other",
];

// Must match the CHECK constraint in supabase/schema.sql.
export const CONDITIONS: string[] = ["New", "Like new", "Good", "Fair"];

export const MAX_TITLE_LENGTH = 100;
export const MAX_DESCRIPTION_LENGTH = 2000;
export const MAX_PHOTOS = 4;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB per photo
export const PHOTO_BUCKET = "item-photos";

// What the browser is allowed to upload (also set on the bucket itself).
export const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

export type ItemStatus = "available" | "sold";

// One row from the items table.
export type Item = {
  id: string;
  seller_id: string;
  title: string;
  description: string;
  price: number;
  negotiable: boolean;
  category: string;
  condition: string;
  image_urls: string[];
  status: ItemStatus;
  created_at: string;
};

// The text fields of the form, before they are checked.
export type ItemDraft = {
  title: string;
  description: string;
  price: string; // still text here: the user typed it
  negotiable: boolean;
  category: string;
  condition: string;
};

// The same fields after validation, with a real number price.
export type ItemValues = {
  title: string;
  description: string;
  price: number;
  negotiable: boolean;
  category: string;
  condition: string;
};

// A draft plus the photo URLs (used by the server actions).
export type ItemWithPhotos = ItemDraft & { imageUrls: string[] };

// Every server action returns this. error = null means "it worked".
export type ActionResult = { error: string | null };

export type ValidationResult =
  | { ok: true; values: ItemValues }
  | { ok: false; error: string };

// Checks the form and returns clean values, or one readable error message.
// photoCount is passed separately so the client can count photos it has not
// uploaded yet.
export function validateItem(draft: ItemDraft, photoCount = 0): ValidationResult {
  const title = draft.title.trim();
  if (title.length < 3) {
    return { ok: false, error: "Please enter a title (at least 3 characters)." };
  }
  if (title.length > MAX_TITLE_LENGTH) {
    return { ok: false, error: `The title must be ${MAX_TITLE_LENGTH} characters or fewer.` };
  }

  const description = draft.description.trim();
  if (description.length > MAX_DESCRIPTION_LENGTH) {
    return { ok: false, error: `The description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer.` };
  }

  // Price is typed as text, so check it carefully.
  const priceText = draft.price.trim();
  const price = Number(priceText);
  if (priceText === "" || !Number.isFinite(price) || price <= 0) {
    return { ok: false, error: "Price must be a number greater than 0." };
  }
  if (price > 99_999_999.99) {
    return { ok: false, error: "That price is too large." };
  }

  if (!CATEGORIES.includes(draft.category)) {
    return { ok: false, error: "Please choose a category." };
  }
  if (!CONDITIONS.includes(draft.condition)) {
    return { ok: false, error: "Please choose the item's condition." };
  }
  if (photoCount > MAX_PHOTOS) {
    return { ok: false, error: `You can add up to ${MAX_PHOTOS} photos.` };
  }

  return {
    ok: true,
    values: {
      title,
      description,
      // Store at most 2 decimal places (the database column is numeric(10,2)).
      price: Math.round(price * 100) / 100,
      negotiable: draft.negotiable,
      category: draft.category,
      condition: draft.condition,
    },
  };
}

// 1200 -> "₹1,200"
export function formatPrice(price: number) {
  const rounded = Math.round(Number(price) * 100) / 100;
  return `₹${rounded.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

// Turns a public photo URL back into the storage path, e.g.
// "https://xxx.supabase.co/storage/v1/object/public/item-photos/USER/a.jpg"
// -> "USER/a.jpg". Returns null if the URL is not one of our photo URLs.
export function photoPathFromUrl(url: string): string | null {
  const marker = `/${PHOTO_BUCKET}/`;
  const index = url.indexOf(marker);
  if (index === -1) return null;
  return decodeURIComponent(url.slice(index + marker.length));
}

// True when a photo URL points inside this user's own storage folder.
// Used by the server actions so nobody can attach someone else's photo.
export function isOwnPhotoUrl(url: string, supabaseUrl: string, userId: string) {
  const base = supabaseUrl.replace(/\/$/, "");
  const prefix = `${base}/storage/v1/object/public/${PHOTO_BUCKET}/${userId}/`;
  return url.startsWith(prefix);
}
