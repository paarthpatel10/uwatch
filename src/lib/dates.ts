import { env } from "@/config/env";

const DAY = 24 * 60 * 60 * 1000;

/** YYYY-MM-DD in the person's time zone. */
export const dayKey = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: env.timeZone }).format(date);

export function formatDate(date: Date): string {
  const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric", timeZone: env.timeZone };
  return new Intl.DateTimeFormat("en-GB", opts).format(date);
}

/** "Today", "Yesterday", "4 days ago", then a plain date. */
export function formatDay(date: Date, now = new Date()): string {
  const days = Math.round((Date.parse(dayKey(now)) - Date.parse(dayKey(date))) / DAY);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return days < 7 ? `${days} days ago` : formatDate(date);
}
