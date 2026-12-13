"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button, LinkButton } from "@/components/ui/button";

// Shows who is logged in, right in the top bar.
// Before this existed, the header always said "Log in" even when the browser
// still had a saved session. That made it look like the site was logging
// people in by itself: clicking "Log in" jumped straight to /sell (because
// proxy.ts sends logged-in users there) while the header still said "Log in".
export default function AuthStatus() {
  const router = useRouter();

  // null = not logged in. "loading" avoids showing the wrong button for a
  // split second while we read the session cookie.
  const [email, setEmail] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready">("loading");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    // Read the saved session once when the page loads.
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setEmail(data.session?.user.email ?? null);
      setStatus("ready");
    });

    // Keep the header correct when the user logs in or out somewhere else
    // (another tab, or after clicking the confirmation link).
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setEmail(session?.user.email ?? null);
      setStatus("ready");
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function handleLogout() {
    setPending(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signOut();

    // If the network call failed, delete the saved session locally anyway.
    // Without this, a failed logout leaves the user logged in silently.
    if (error) {
      await supabase.auth.signOut({ scope: "local" });
    }

    setEmail(null);
    setPending(false);

    // Go back to the public landing page and re-render the server pages
    // with the now-empty cookies.
    router.push("/");
    router.refresh();
  }

  // Nothing known yet: show an empty placeholder of the same size so the
  // header does not jump around on slow connections.
  if (status === "loading") {
    return <span className="h-9 w-16 animate-pulse bg-surface-raised" />;
  }

  if (email) {
    return (
      <div className="flex items-center gap-1">
        <span
          className="hidden max-w-36 truncate font-mono text-caption text-muted sm:inline"
          title={email}
        >
          {email}
        </span>
        <Button variant="ghost" size="sm" onClick={handleLogout} disabled={pending}>
          {pending ? "Logging out…" : "Log out"}
        </Button>
      </div>
    );
  }

  return (
    <LinkButton href="/login" variant="secondary" size="sm">
      Log in
    </LinkButton>
  );
}
