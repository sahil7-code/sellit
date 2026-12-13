import Link from "next/link";
import { Card } from "@/components/ui/card";
import { formatPrice, type Item } from "@/lib/items";

// Just the fields the feed card needs. The Buy page selects only these.
export type ItemCardData = Pick<
  Item,
  "id" | "title" | "price" | "negotiable" | "category" | "condition" | "image_urls"
>;

// One item in the Buy grid. The whole card is a link to the detail page,
// which is easy to tap on a phone.
export default function ItemCard({ item }: { item: ItemCardData }) {
  return (
    <Link
      href={`/buy/${item.id}`}
      className="block h-full focus-visible:shadow-focus focus-visible:outline-none"
    >
      <Card padding="none" interactive className="flex h-full flex-col overflow-hidden">
        {/* First photo only. Plain <img> keeps Supabase URLs working on
            networks where next/image cannot reach the Storage host. */}
        <div className="aspect-[4/3] w-full overflow-hidden border-b-2 border-line bg-surface">
          {item.image_urls?.[0] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.image_urls[0]}
              alt={item.title}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="flex h-full items-center justify-center text-caption text-faint">
              No photo
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col p-3">
          <p className="font-mono text-body font-bold text-ink">
            {formatPrice(Number(item.price))}
          </p>
          <h2 className="mt-1 line-clamp-2 text-small font-bold leading-snug text-ink">
            {item.title}
          </h2>
          <p className="mt-auto pt-1 text-caption text-muted">
            {item.category} · {item.condition}
          </p>
          {item.negotiable && (
            <p className="mt-1 text-overline font-bold uppercase tracking-chip text-ink">
              Negotiable
            </p>
          )}
        </div>
      </Card>
    </Link>
  );
}
