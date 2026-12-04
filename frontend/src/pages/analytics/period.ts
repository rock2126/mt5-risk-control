export const presets = [
  "today",
  "three",
  "week",
  "month",
  "seven",
  "thirty",
] as const;
export type Preset = (typeof presets)[number];
const days = 86_400_000;
export function periodEnding(end: string, preset: Preset) {
  // Daily reports close at the end of the previous server day.
  const yesterday = Date.parse(end + "T00:00:00Z");
  const today = new Date(yesterday + days);
  const date = (value: number) => new Date(value).toISOString().slice(0, 10);
  if (preset === "today")
    return { from: date(today.valueOf()), to: date(today.valueOf()) };
  const start = {
    three: today.valueOf() - 2 * days,
    week: today.valueOf() - ((today.getUTCDay() + 6) % 7) * days,
    month: Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1),
    seven: yesterday - 6 * days,
    thirty: yesterday - 29 * days,
  }[preset];
  return { from: date(start), to: date(Math.max(start, yesterday)) };
}
