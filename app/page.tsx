import Link from "next/link";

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
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:py-20">
      <p className="inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-800">
        Second-hand, on campus
      </p>

      <h1 className="mt-4 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
        Buy and sell on your campus.
      </h1>
      <p className="mt-4 max-w-lg text-lg text-zinc-600">
        Books, laptops, cycles, hostel gear and more — straight from students
        at your college.
      </p>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link
          href="/buy"
          className="inline-flex h-12 items-center justify-center rounded-xl bg-emerald-600 px-6 font-medium text-white transition-colors hover:bg-emerald-700 sm:min-w-40"
        >
          Buy items
        </Link>
        <Link
          href="/sell"
          className="inline-flex h-12 items-center justify-center rounded-xl border border-zinc-300 bg-white px-6 font-medium text-zinc-800 transition-colors hover:bg-zinc-100 sm:min-w-40"
        >
          Sell an item
        </Link>
      </div>
      <p className="mt-3 text-sm text-zinc-500">
        Browsing is open to everyone. You need an account to sell.
      </p>

      <div className="mt-12 grid gap-4 sm:grid-cols-3">
        {highlights.map((highlight) => (
          <div
            key={highlight.title}
            className="rounded-2xl border border-zinc-200 bg-white p-5"
          >
            <h2 className="font-medium">{highlight.title}</h2>
            <p className="mt-1 text-sm text-zinc-600">{highlight.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
