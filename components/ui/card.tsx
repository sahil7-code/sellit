import type { ComponentProps } from "react";
import { cn } from "./cn";

type CardProps = ComponentProps<"div"> & {
  // Cards in DESIGN.md have 24px padding. "sm" is handy on phones and
  // for compact list rows.
  padding?: "none" | "sm" | "md";
  // Only add the black hover border to cards people can interact with.
  interactive?: boolean;
};

const paddingClasses = {
  none: "",
  sm: "p-4",
  md: "p-6",
};

export function Card({ padding = "md", interactive = false, className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-none border-2 border-line bg-page transition-colors",
        paddingClasses[padding],
        interactive && "hover:border-ink",
        className
      )}
      {...props}
    />
  );
}
