import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "./cn";

// Button styles from DESIGN.md. Every button is square, has a 2px border
// and uses bold uppercase text.
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

type StyleProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
};

const variants: Record<ButtonVariant, string> = {
  // Black by default. Turns red on hover: red is saved for the main action.
  primary:
    "border-ink bg-ink text-page enabled:hover:border-accent enabled:hover:bg-accent enabled:active:border-accent-strong enabled:active:bg-accent-strong",
  secondary:
    "border-ink bg-transparent text-ink enabled:hover:bg-ink enabled:hover:text-page enabled:active:border-ink-soft enabled:active:bg-ink-soft",
  ghost:
    "border-transparent bg-transparent text-ink enabled:hover:text-accent enabled:active:text-accent-strong",
  // Used for destructive actions such as Delete.
  danger:
    "border-accent bg-transparent text-accent-strong enabled:hover:bg-accent enabled:hover:text-page enabled:active:border-accent-strong enabled:active:bg-accent-strong",
};

const sizes: Record<ButtonSize, string> = {
  sm: "px-4 py-1.5 text-button-sm",
  md: "px-6 py-2.5 text-button-md",
  lg: "px-8 py-3.5 text-button-lg",
};

// Shared classes. Also exported so links can look like buttons.
export function buttonClasses({ variant = "primary", size = "md", className }: StyleProps = {}) {
  return cn(
    // min-h-11 keeps every button easy to tap on a phone (44px).
    "inline-flex min-h-11 items-center justify-center rounded-none border-2 text-center font-sans font-bold uppercase tracking-button transition-colors",
    "focus-visible:shadow-focus focus-visible:outline-none",
    // DESIGN.md disabled style: faded and no pointer.
    "disabled:cursor-not-allowed disabled:opacity-35",
    variants[variant],
    sizes[size],
    className
  );
}

// A normal <button>. type defaults to "button" so it never submits a form
// by accident; pass type="submit" for form submits.
export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & StyleProps) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, className })}
      {...props}
    />
  );
}

// The same look, but for navigation. Use this for <Link> buttons.
export function LinkButton({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & StyleProps) {
  return <Link className={buttonClasses({ variant, size, className })} {...props} />;
}
