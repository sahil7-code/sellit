import type { ComponentProps } from "react";
import { cn } from "./cn";

// One shared style for every text field, textarea and select.
// 44px tall, 2px border, square corners and the black focus ring.
const fieldBase = cn(
  "w-full rounded-none border-2 border-line-medium bg-page text-body text-ink outline-none transition-colors",
  "placeholder:text-faint",
  "focus:border-ink focus:shadow-focus",
  // Screen readers announce invalid fields; design turns the border red.
  "aria-invalid:border-accent",
  "disabled:cursor-not-allowed disabled:bg-surface disabled:opacity-50"
);

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(fieldBase, "h-field px-3.5", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(fieldBase, "min-h-28 resize-y px-3.5 py-2", className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(fieldBase, "h-field px-3.5", className)} {...props} />;
}
