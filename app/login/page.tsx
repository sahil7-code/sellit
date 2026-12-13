import type { Metadata } from "next";
import Link from "next/link";
import LoginForm from "./login-form";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Log in · Sell It",
};

export default function LoginPage() {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-12 sm:py-16">
      <Card>
        <p className="text-overline font-bold uppercase text-muted">Account</p>
        <h1 className="mt-2 font-display text-subhead uppercase">Welcome back</h1>
        <p className="mt-2 text-small text-muted">
          Log in to post items and chat with buyers.
        </p>

        <LoginForm />
      </Card>

      <p className="mt-6 text-center text-caption text-muted">
        New here?{" "}
        <Link
          href="/signup"
          className="font-bold text-ink underline decoration-2 underline-offset-4 hover:bg-surface-raised focus-visible:shadow-focus focus-visible:outline-none"
        >
          Create an account
        </Link>
      </p>
      <p className="mt-2 text-center text-caption">
        <Link href="/" className="text-muted underline underline-offset-4 hover:text-ink">
          Back to home
        </Link>
      </p>
    </div>
  );
}
