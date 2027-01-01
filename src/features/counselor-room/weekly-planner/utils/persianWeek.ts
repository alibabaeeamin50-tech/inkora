export interface PersianWeekInfo {
  weekId: string;
  weekStartIso: string;
  weekEndIso: string;
  label: string;
  days: Array<{
    isoDate: string;
    persianDate: string;
    weekdayName: string;
  }>;
}

const PERSIAN_FORMATTER = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "UTC"
});

const WEEKDAY_FORMATTER = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  weekday: "long",
  timeZone: "UTC"
});

function toIsoDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatPersianDate(date: Date): string {
  return PERSIAN_FORMATTER.format(date);
}

function startOfDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12));
}

function getTehranCalendarDate(date: Date): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return new Date(Date.UTC(value("year"), value("month") - 1, value("day"), 12));
}

function addDays(date: Date, amount: number): Date {
  const next = startOfDay(date);
  next.setUTCDate(next.getUTCDate() + amount);
  return next;
}

export function getSaturdayStart(dateInput: Date | string = new Date()) {
  const date = startOfDay(
    typeof dateInput === "string"
      ? new Date(`${dateInput.slice(0, 10)}T12:00:00Z`)
      : getTehranCalendarDate(dateInput)
  );
  const gregorianSaturdayOffset = (date.getUTCDay() - 6 + 7) % 7;
  return addDays(date, -gregorianSaturdayOffset);
}

export function getPersianWeekInfo(
  dateInput: Date | string = new Date(),
  offsetWeeks = 0
): PersianWeekInfo {
  const start = addDays(getSaturdayStart(dateInput), offsetWeeks * 7);
  const end = addDays(start, 6);
  const startIso = toIsoDate(start);
  const endIso = toIsoDate(end);
  const startParts = formatPersianDate(start);
  const endParts = formatPersianDate(end);

  return {
    weekId: startIso,
    weekStartIso: startIso,
    weekEndIso: endIso,
    label: `${startParts} تا ${endParts}`,
    days: Array.from({ length: 7 }, (_, index) => {
      const date = addDays(start, index);
      return {
        isoDate: toIsoDate(date),
        persianDate: formatPersianDate(date),
        weekdayName: WEEKDAY_FORMATTER.format(date)
      };
    })
  };
}

export function getPersianToday(): {
  isoDate: string;
  label: string;
  weekdayName: string;
} {
  const date = startOfDay(getTehranCalendarDate(new Date()));
  return {
    isoDate: toIsoDate(date),
    label: formatPersianDate(date),
    weekdayName: WEEKDAY_FORMATTER.format(date)
  };
}
