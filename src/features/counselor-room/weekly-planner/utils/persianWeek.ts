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
  day: "2-digit"
});

const WEEKDAY_FORMATTER = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  weekday: "long"
});

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatPersianDate(date: Date): string {
  return PERSIAN_FORMATTER.format(date);
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, amount: number): Date {
  const next = startOfDay(date);
  next.setDate(next.getDate() + amount);
  return next;
}

export function getSaturdayStart(dateInput: Date | string = new Date()) {
  const date = startOfDay(
    typeof dateInput === "string" ? new Date(`${dateInput}T12:00:00`) : dateInput
  );
  const gregorianSaturdayOffset = (date.getDay() - 6 + 7) % 7;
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
  const date = startOfDay(new Date());
  return {
    isoDate: toIsoDate(date),
    label: formatPersianDate(date),
    weekdayName: WEEKDAY_FORMATTER.format(date)
  };
}
