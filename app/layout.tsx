import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import AuthStatus from "@/components/auth-status";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Sell It",
  description: "Buy and sell second-hand items on your college campus.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-dvh flex-col bg-zinc-50 text-zinc-900">
        {/* Top bar. Kept simple on purpose: it works on a phone first. */}
        <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/90 backdrop-blur">
          <nav className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-4">
            <Link href="/" className="text-lg font-semibold tracking-tight">
              Sell<span className="text-emerald-600">It</span>
            </Link>

            <div className="flex items-center gap-1 text-sm">
              <Link
                href="/buy"
                className="rounded-full px-3 py-2 text-zinc-600 transition-colors hover:bg-zinc-100"
              >
                Buy
              </Link>
              <Link
                href="/sell"
                className="rounded-full px-3 py-2 text-zinc-600 transition-colors hover:bg-zinc-100"
              >
                Sell
              </Link>
              <Link
                href="/my-listings"
                className="rounded-full px-3 py-2 text-zinc-600 transition-colors hover:bg-zinc-100"
              >
                My listings
              </Link>
              {/* Shows "Log in", or the user's email + "Log out". */}
              <AuthStatus />
            </div>
          </nav>
        </header>

        <main className="flex flex-1 flex-col">{children}</main>

        <footer className="border-t border-zinc-200 px-4 py-6 text-center text-xs text-zinc-500">
          Sell It — for students of one college.
        </footer>
      </body>
    </html>
  );
}
