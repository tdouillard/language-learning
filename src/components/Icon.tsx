import { ICONS } from "shared-style-lib/pebble/src/icons.ts";

/* Outline icon from the Pebble set (decorative). */
export function Icon({ name }: { name: string }) {
  return (
    <svg
      className="pb-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: (ICONS as Record<string, string>)[name] ?? "" }}
    />
  );
}
