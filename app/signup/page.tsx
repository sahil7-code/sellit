import type { Metadata } from "next";
import Link from "next/link";
import SignupForm from "./signup-form";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Sign up · Sell It",
};

export default function SignupPage() {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-12 sm:py-16">
      <Card>
        <p className="text-overline font-bold uppercase text-muted">Account</p>
        <h1 className="mt-2 font-display text-subhead uppercase">Create your account</h1>
        <p className="mt-2 text-small text-muted">
          Only students of your college should sign up.
        </p>

        <SignupForm />
      </Card>

      <p className="mt-6 text-center text-caption text-muted">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-bold text-ink underline decoration-2 underline-offset-4 hover:bg-surface-raised focus-visible:shadow-focus focus-visible:outline-none"
        >
          Log in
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
