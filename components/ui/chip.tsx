import type { ComponentProps } from "react";
import { cn } from "./cn";

// Filter chip from DESIGN.md. Phase 3 will use these for category filters,
// so the selected state is already built in.
export function Chip({
  selected = false,
  className,
  ...props
}: ComponentProps<"span"> & { selected?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-none border-2 px-3.5 py-1 text-caption font-bold uppercase tracking-chip transition-colors",
        selected
          ? "border-ink bg-ink text-page"
          : "border-line-medium bg-transparent text-muted",
        className
      )}
      {...props}
    />
  );
}

// Status chip for Available / Sold / warnings.
// Sold uses the red "danger" tone on purpose; errors and sold items are the
// only other places red is allowed.
export type StatusTone = "success" | "warning" | "danger" | "neutral";

const tones: Record<StatusTone, string> = {
  success: "border-success bg-success-soft text-success",
  warning: "border-warning bg-warning-soft text-warning",
  danger: "border-accent bg-danger-soft text-accent-strong",
  neutral: "border-line-medium bg-page text-muted",
};

export function StatusChip({
  tone,
  className,
  ...props
}: ComponentProps<"span"> & { tone: StatusTone }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-none border-2 px-3 py-1 text-overline font-bold uppercase tracking-button",
        tones[tone],
        className
      )}
      {...props}
    />
  );
}
