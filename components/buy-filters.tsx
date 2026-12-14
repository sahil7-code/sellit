import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { cn } from "@/components/ui/cn";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CATEGORIES } from "@/lib/items";
import { buildBuyHref, hasActiveFilters, type BuyFilters } from "@/lib/buy";

// The search box, price range and category chips for the Buy page.
// This is a Server Component: submitting the form reloads /buy with the values
// in the address bar, and the database does the filtering.
export default function BuyFilters({ filters }: { filters: BuyFilters }) {
  return (
    <div className="mt-6">
      <div className="border-2 border-line bg-surface p-4">
        <form method="get" action="/buy" className="flex flex-col gap-3">
          {/* Remember the chosen category when the search form is submitted. */}
          {filters.category && (
            <input type="hidden" name="category" value={filters.category} />
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="buy-q">Search</Label>
            <Input
              id="buy-q"
              name="q"
              type="search"
              autoComplete="off"
              maxLength={100}
              placeholder="Search by title"
              defaultValue={filters.q}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="buy-min">Min (₹)</Label>
              <Input
                id="buy-min"
                name="min"
                type="text"
                inputMode="decimal"
                placeholder="0"
                defaultValue={filters.min ?? ""}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="buy-max">Max (₹)</Label>
              <Input
                id="buy-max"
                name="max"
                type="text"
                inputMode="decimal"
                placeholder="Any"
                defaultValue={filters.max ?? ""}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="sm" className="w-full sm:w-auto">
              Apply filters
            </Button>
            {hasActiveFilters(filters) && (
              <Link
                href="/buy"
                className="inline-flex min-h-11 items-center text-caption font-bold uppercase tracking-button text-muted underline decoration-2 underline-offset-4 hover:text-ink focus-visible:shadow-focus focus-visible:outline-none"
              >
                Clear all
              </Link>
            )}
          </div>
        </form>
      </div>

      {/* On phones the 8 categories would push the items far down the page,
          so they live behind a native expandable row. From 640px up they are
          always visible. */}
      <details className="mt-4 sm:hidden">
        <summary className="flex min-h-11 cursor-pointer items-center border-2 border-line-medium bg-page px-3 py-2 text-caption font-bold uppercase tracking-button text-ink focus-visible:shadow-focus focus-visible:outline-none">
          Category: {filters.category || "All"}
        </summary>
        <CategoryChips filters={filters} className="mt-2" />
      </details>

      <div className="mt-4 hidden sm:block">
        <p className="text-overline font-bold uppercase tracking-button text-muted">
          Category
        </p>
        <CategoryChips filters={filters} className="mt-2" />
      </div>
    </div>
  );
}

// "All" plus the 8 categories. Each chip is a link that keeps the other
// filters, so the chosen category is part of the URL.
function CategoryChips({
  filters,
  className,
}: {
  filters: BuyFilters;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label="Filter by category"
      className={cn("flex flex-wrap gap-2", className)}
    >
      <FilterChipLink
        href={buildBuyHref(filters, { category: "" })}
        selected={!filters.category}
        label="All"
      />
      {CATEGORIES.map((category) => (
        <FilterChipLink
          key={category}
          href={buildBuyHref(filters, { category })}
          selected={filters.category === category}
          label={category}
        />
      ))}
    </div>
  );
}

// A chip that behaves like a link, so the chosen filter is in the URL.
function FilterChipLink({
  href,
  selected,
  label,
}: {
  href: string;
  selected: boolean;
  label: string;
}) {
  return (
    <Link
      href={href}
      aria-current={selected ? "true" : undefined}
      className="inline-flex min-h-11 items-center focus-visible:shadow-focus focus-visible:outline-none"
    >
      <Chip selected={selected}>{label}</Chip>
    </Link>
  );
}
