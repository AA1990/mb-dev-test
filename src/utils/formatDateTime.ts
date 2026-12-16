// One readable, unambiguous format for every date in the UI, e.g. "16 Dec 2026, 10:14".
const FORMATTER = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

export function formatDateTime(iso: string | null): string {
  return iso === null ? "-" : FORMATTER.format(new Date(iso));
}
