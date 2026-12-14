import type { Metadata } from "next";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Sell It — buy and sell on your campus",
  description:
    "A marketplace for students of one college to buy and sell second-hand books, electronics, cycles and hostel items.",
};

// Small highlights shown under the two main buttons.
const highlights = [
  {
    title: "Your college only",
    text: "Every listing comes from a student in your own college.",
  },
  {
    title: "Chat before you buy",
    text: "Ask questions and agree on a price in chat, not on the listing.",
  },
  {
    title: "Always up to date",
    text: "Sold items are removed, so you only see what is still available.",
  },
];

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:py-16 lg:py-24">
      <p className="inline-block border-b-2 border-ink pb-1 text-overline font-bold uppercase text-muted">
        Second-hand, on campus
      </p>

      <h1 className="mt-6 max-w-2xl text-balance font-display text-headline uppercase sm:text-display">
        Buy and sell on your campus.
      </h1>
      <p className="mt-5 max-w-lg text-lede text-muted">
        Books, laptops, cycles, hostel gear and more — straight from students
        at your college.
      </p>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <LinkButton href="/buy" size="lg" className="w-full sm:w-auto sm:min-w-40">
          Buy items
        </LinkButton>
        <LinkButton
          href="/sell"
          variant="secondary"
          size="lg"
          className="w-full sm:w-auto sm:min-w-40"
        >
          Sell an item
        </LinkButton>
      </div>
      <p className="mt-3 text-caption text-muted">
        Browsing is open to everyone. You need an account to sell.
      </p>

      <div className="mt-16 grid gap-4 sm:grid-cols-3">
        {highlights.map((highlight, index) => (
          <Card key={highlight.title} className="flex flex-col gap-3">
            {/* Magazine-style numbers in Space Mono. */}
            <span className="font-mono text-code text-faint">
              {String(index + 1).padStart(2, "0")}
            </span>
            <h2 className="text-body font-bold">{highlight.title}</h2>
            <p className="text-small text-muted">{highlight.text}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
