// Everything about the Buy page filters in one place.
// The filters live in the URL, for example:
//   /buy?q=math&category=Electronics&min=500&max=2000
// This file turns those messy URL values into clean numbers/text, and builds
// the links for the category chips.

import { CATEGORIES } from "@/lib/items";

// The shape Next.js gives us in `searchParams`. Every value is optional and
// a repeated key (?q=a&q=b) arrives as an array.
export type BuySearchParams = {
  [key: string]: string | string[] | undefined;
};

export type BuyFilters = {
  q: string; // search text, "" means no search
  category: string; // "" means all categories
  min: number | null; // null means no minimum
  max: number | null; // null means no maximum
};

// Used when the page first opens with no query string.
export function emptyFilters(): BuyFilters {
  return { q: "", category: "", min: null, max: null };
}

// Take the first value if a key appears more than once.
function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

// Turn text like "1,200" or "₹1200" into 1200.
// Returns null for blank or invalid input, so the filter is simply ignored.
function parsePrice(value: string | undefined) {
  if (!value) return null;

  const cleaned = value.replace(/[₹,\s]/g, "");
  if (cleaned === "") return null;

  const price = Number(cleaned);
  if (!Number.isFinite(price) || price < 0) return null;

  // Same rounding as the database column: numeric(10,2).
  return Math.round(price * 100) / 100;
}

// Clean up whatever the user put in the address bar.
export function parseBuyFilters(params: BuySearchParams): BuyFilters {
  const q = (first(params.q) ?? "").trim().slice(0, 100);

  const rawCategory = first(params.category) ?? "";
  // Ignore categories that are not in our list.
  const category = CATEGORIES.includes(rawCategory) ? rawCategory : "";

  let min = parsePrice(first(params.min));
  let max = parsePrice(first(params.max));

  // If someone types max smaller than min, quietly swap them.
  if (min !== null && max !== null && min > max) {
    [min, max] = [max, min];
  }

  return { q, category, min, max };
}

// True when at least one filter is set (used to show "Clear all").
export function hasActiveFilters(filters: BuyFilters) {
  return Boolean(
    filters.q || filters.category || filters.min !== null || filters.max !== null
  );
}

// Build a /buy link from the current filters plus a change.
// Example: buildBuyHref(filters, { category: "Electronics" })
// Only non-empty values go into the URL, so links stay clean.
export function buildBuyHref(
  filters: BuyFilters,
  changes: Partial<BuyFilters> = {}
) {
  const next = { ...filters, ...changes };
  const params = new URLSearchParams();

  if (next.q) params.set("q", next.q);
  if (next.category) params.set("category", next.category);
  if (next.min !== null) params.set("min", String(next.min));
  if (next.max !== null) params.set("max", String(next.max));

  const query = params.toString();
  return query ? `/buy?${query}` : "/buy";
}

// In SQL LIKE, % and _ are wildcards. Escape them so a search for "50%"
// looks for the actual characters instead of matching everything.
export function escapeLike(term: string) {
  return term.replace(/[\\%_]/g, "\\$&");
}
