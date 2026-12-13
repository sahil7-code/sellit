"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError, Label } from "@/components/ui/label";

export default function SignupForm() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setPending(true);

    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        // Where Supabase sends people after they click the confirmation link.
        // Our /auth/confirm route turns that link into a logged-in session.
        emailRedirectTo: `${window.location.origin}/auth/confirm`,
        // Saved on the user in Supabase Auth. Phase 2 copies this into
        // the public profiles table.
        data: { full_name: fullName.trim() },
      },
    });

    if (error) {
      setError(error.message);
      setPending(false);
      return;
    }

    // If the email is already registered, Supabase does not return an error
    // (so the site cannot be used to discover who has an account). It returns
    // a user with no identities instead.
    if (data.user && data.user.identities?.length === 0) {
      setError("This email already has an account. Try logging in instead.");
      setPending(false);
      return;
    }

    // No session yet: the account becomes active after the email is confirmed.
    setDone(true);
  }

  if (done) {
    return (
      <div className="mt-6 border-2 border-success bg-success-soft p-4 text-small">
        <p className="text-overline font-bold uppercase text-success">Check your email</p>
        <p className="mt-2">
          We sent a confirmation link to <span className="font-bold">{email}</span>.
          Open it to finish creating your account.
        </p>
        <p className="mt-3">
          Nothing yet? Wait a minute, check spam, then try again.
        </p>
        <Link
          href="/login"
          className="mt-3 inline-block font-bold underline decoration-2 underline-offset-4 focus-visible:shadow-focus focus-visible:outline-none"
        >
          Go to log in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="signup-name">Full name</Label>
        <Input
          id="signup-name"
          type="text"
          name="fullName"
          required
          autoComplete="name"
          placeholder="Your name"
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="signup-email">Email</Label>
        <Input
          id="signup-email"
          type="email"
          name="email"
          required
          autoComplete="email"
          placeholder="you@college.edu"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="signup-password">Password</Label>
        <Input
          id="signup-password"
          type="password"
          name="password"
          required
          minLength={8}
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>

      {error && <FormError>{error}</FormError>}

      <Button type="submit" disabled={pending} className="mt-2 w-full">
        {pending ? "Creating account…" : "Create account"}
      </Button>

      <p className="text-center text-caption text-muted">
        You must confirm your email before you can log in.
      </p>
    </form>
  );
}
