export const OPENING_HOUR_DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export type OpeningHourDay = (typeof OPENING_HOUR_DAYS)[number];

export type OpeningHourSlot = {
  is_open: boolean;
  open: string;
  close: string;
}

export type OpeningHours = Record<OpeningHourDay, OpeningHourSlot>;

const CLOSED_DAY: OpeningHourSlot = { is_open: false, open: "11:30", close: "23:00" };

export const DEFAULT_OPENING_HOURS: OpeningHours = Object.fromEntries(
  OPENING_HOUR_DAYS.map((day) => [day, { ...CLOSED_DAY }]),
) as OpeningHours;

export const OPENING_HOUR_DAY_LABELS: Record<OpeningHourDay, string> = {
  monday: "Lundi",
  tuesday: "Mardi",
  wednesday: "Mercredi",
  thursday: "Jeudi",
  friday: "Vendredi",
  saturday: "Samedi",
  sunday: "Dimanche",
};

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeOpeningHours(value: unknown): OpeningHours {
  const source = isRecord(value) ? value : {};

  return Object.fromEntries(
    OPENING_HOUR_DAYS.map((day) => {
      const candidate = source[day];
      if (
        !isRecord(candidate)
        || typeof candidate.is_open !== "boolean"
        || typeof candidate.open !== "string"
        || typeof candidate.close !== "string"
        || !TIME_PATTERN.test(candidate.open)
        || !TIME_PATTERN.test(candidate.close)
      ) {
        return [day, { ...CLOSED_DAY }];
      }

      return [day, {
        is_open: candidate.is_open,
        open: candidate.open,
        close: candidate.close,
      }];
    }),
  ) as OpeningHours;
}

export function hasConfiguredOpeningHours(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return OPENING_HOUR_DAYS.some((day) => isRecord(value[day]));
}

export interface FormattedOpeningHour {
  day: OpeningHourDay;
  label: string;
  value: string;
  isOpen: boolean;
}

export function formatOpeningHours(value: unknown): FormattedOpeningHour[] {
  const hours = normalizeOpeningHours(value);
  return OPENING_HOUR_DAYS.map((day) => ({
    day,
    label: OPENING_HOUR_DAY_LABELS[day],
    value: hours[day].is_open ? `${hours[day].open} – ${hours[day].close}` : "Fermé",
    isOpen: hours[day].is_open,
  }));
}
