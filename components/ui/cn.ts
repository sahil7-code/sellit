// Tiny helper for joining class names. It keeps the UI components readable
// without adding a library like clsx.
export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}
