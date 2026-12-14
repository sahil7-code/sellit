"use client";

import { useState, useTransition } from "react";
import { reportItem } from "@/app/buy/[id]/actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormError } from "@/components/ui/label";
import { REPORT_REASONS, type ReportReason } from "@/lib/reports";

// Small report form for an item page. It stays out of the way until opened.
export default function ReportListing({
  itemId,
  isLoggedIn,
}: {
  itemId: string;
  isLoggedIn: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | "">("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleSubmit() {
    if (!reason) {
      setError("Please choose a reason.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await reportItem(itemId, reason);
      if (result.error) {
        setError(result.error);
        return;
      }
      setDone(true);
      setOpen(false);
    });
  }

  if (done) {
    return (
      <p className="mt-6 border-2 border-line-medium bg-surface px-4 py-3 text-small text-muted" role="status">
        Thanks. We&apos;ll review this listing.
      </p>
    );
  }

  return (
    <div className="mt-6">
      {!open ? (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setError(null);
          }}
          className="inline-flex min-h-11 items-center text-caption font-bold uppercase tracking-button text-muted underline decoration-2 underline-offset-4 hover:text-ink focus-visible:shadow-focus focus-visible:outline-none"
        >
          Report listing
        </button>
      ) : (
        <Card padding="sm">
          <fieldset>
            <legend className="text-overline font-bold uppercase tracking-button text-ink">
              Report this listing
            </legend>
            <p className="mt-2 text-small text-muted">
              Tell us what is wrong. Reports are private.
            </p>

            <div className="mt-3 flex flex-col">
              {REPORT_REASONS.map((option) => (
                <label
                  key={option.value}
                  className="flex min-h-11 cursor-pointer items-center gap-3 text-small text-ink"
                >
                  <input
                    type="radio"
                    name="report-reason"
                    value={option.value}
                    checked={reason === option.value}
                    onChange={() => setReason(option.value)}
                    className="size-control shrink-0 cursor-pointer accent-ink focus-visible:shadow-focus focus-visible:outline-none"
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {!isLoggedIn && (
            <p className="mt-3 text-small text-muted">You need to log in to send a report.</p>
          )}

          {error && <FormError className="mt-3">{error}</FormError>}

          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={handleSubmit} disabled={pending}>
              {pending ? "Sending…" : "Send report"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setOpen(false);
                setError(null);
              }}
              disabled={pending}
            >
              Cancel
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
