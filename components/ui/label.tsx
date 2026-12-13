import type { ComponentProps } from "react";
import { cn } from "./cn";

// Form labels are small, bold and uppercase, like section labels in a magazine.
export function Label({ className, ...props }: ComponentProps<"label">) {
  return (
    <label
      className={cn("block text-caption font-bold uppercase tracking-button text-ink", className)}
      {...props}
    />
  );
}

// Small gray note under a field.
export function FieldHint({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("text-caption text-muted", className)} {...props} />;
}

// Small red text under a single field. The darker red keeps it readable.
export function FieldError({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      role="alert"
      className={cn("text-caption font-medium text-accent-strong", className)}
      {...props}
    />
  );
}

// Red box for a form-wide error, such as a failed login or upload.
export function FormError({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      role="alert"
      className={cn(
        "border-2 border-accent bg-danger-soft px-3 py-2 text-small text-accent-strong",
        className
      )}
      {...props}
    />
  );
}
