import type { Metadata } from "next";
import { Archivo_Black, Space_Mono, Work_Sans } from "next/font/google";
import Link from "next/link";
import AuthStatus from "@/components/auth-status";
import "./globals.css";

// The three fonts from DESIGN.md. next/font downloads them at build time and
// serves them from our own site, so no request goes to Google at runtime.
const archivoBlack = Archivo_Black({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-archivo",
  display: "swap",
});

const workSans = Work_Sans({
  subsets: ["latin"],
  variable: "--font-work-sans",
  display: "swap",
});

const spaceMono = Space_Mono({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-space-mono",
  display: "swap",
});

// Page titles use the template, so a page that sets title: "Buy" becomes
// "Buy · Sell It". Pages that already include "· Sell It" still work.
export const metadata: Metadata = {
  title: {
    default: "Sell It",
    template: "%s · Sell It",
  },
  description: "Buy and sell second-hand items on your college campus.",
};

// Shared nav link style. Small uppercase labels keep the header compact
// enough for a phone.
const navLink =
  "px-1.5 py-2 text-caption font-bold uppercase tracking-button text-muted transition-colors hover:bg-surface-raised hover:text-ink focus-visible:shadow-focus focus-visible:outline-none sm:px-3";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${archivoBlack.variable} ${workSans.variable} ${spaceMono.variable} h-full`}
    >
      <body className="flex min-h-dvh flex-col bg-page text-ink">
        {/* Flat sticky top bar with a strong black rule. */}
        <header className="sticky top-0 z-10 border-b-2 border-ink bg-page">
          <nav className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-2 px-4">
            <Link
              href="/"
              className="font-display text-base uppercase leading-none tracking-tight focus-visible:shadow-focus focus-visible:outline-none sm:text-lg"
            >
              Sell It
            </Link>

            <div className="flex items-center gap-0.5 sm:gap-1">
              <Link href="/buy" className={navLink}>
                Buy
              </Link>
              <Link href="/sell" className={navLink}>
                Sell
              </Link>
              {/* "Listings" instead of "My listings" so it fits on a phone. */}
              <Link href="/my-listings" className={navLink}>
                Listings
              </Link>
              <Link href="/inbox" className={navLink}>
                Inbox
              </Link>
              {/* Shows "Log in", or the user's email + "Log out". */}
              <AuthStatus />
            </div>
          </nav>
        </header>

        <main className="flex flex-1 flex-col">{children}</main>

        <footer className="border-t-2 border-line px-4 py-6 text-center text-overline font-bold uppercase text-muted">
          Sell It — for students of one college.
        </footer>
      </body>
    </html>
  );
}
