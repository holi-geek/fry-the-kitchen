export interface DayHours {
  open: string | null;
  close: string | null;
  closed: boolean;
}

export type OpeningHoursMap = Record<"mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun", DayHours>;

export const DEFAULT_OPENING_HOURS: OpeningHoursMap = {
  mon: { open: "09:00", close: "19:00", closed: false },
  tue: { open: "09:00", close: "19:00", closed: false },
  wed: { open: "09:00", close: "19:00", closed: false },
  thu: { open: "09:00", close: "19:00", closed: false },
  fri: { open: "09:00", close: "19:00", closed: false },
  sat: { open: "10:00", close: "19:30", closed: false },
  sun: { open: null, close: null, closed: true },
};

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function isKitchenOpenNow(
  hours: Partial<OpeningHoursMap> | null | undefined,
  timezone = "Africa/Lubumbashi",
  now: Date = new Date()
): boolean {
  const merged = { ...DEFAULT_OPENING_HOURS, ...(hours ?? {}) };
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const weekdayMap: Record<string, keyof OpeningHoursMap> = {
    Mon: "mon",
    Tue: "tue",
    Wed: "wed",
    Thu: "thu",
    Fri: "fri",
    Sat: "sat",
    Sun: "sun",
  };

  const weekdayToken = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const hourToken = parts.find((p) => p.type === "hour")?.value ?? "00";
  const minuteToken = parts.find((p) => p.type === "minute")?.value ?? "00";

  const day = merged[weekdayMap[weekdayToken] ?? "mon"];
  if (!day || day.closed || !day.open || !day.close) {
    return false;
  }

  const currentMinutes = Number(hourToken) * 60 + Number(minuteToken);
  return currentMinutes >= toMinutes(day.open) && currentMinutes <= toMinutes(day.close);
}
