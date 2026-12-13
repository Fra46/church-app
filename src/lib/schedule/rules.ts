export const CENA_DEL_SENOR_SLUG = "cena-del-senor";
export const CENA_DEL_SENOR_HOMBRE_SLUG = "cena-del-senor-hombre";
export const CENA_DEL_SENOR_MUJER_SLUG = "cena-del-senor-mujer";

export function isCenaDelSenorRole(slug: string) {
  return slug === CENA_DEL_SENOR_SLUG || slug.startsWith("cena-del-senor");
}

const WEEKDAY_TO_INDEX: Record<string, number> = {
  Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
};

/** Day of week (0=Sunday) in the given IANA timezone. */
export function getDayOfWeekInTimeZone(date: Date, timeZone = "America/Bogota"): number {
  const short = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" }).format(date);
  return WEEKDAY_TO_INDEX[short] ?? 0;
}

/** Day of month (1-31) in the given IANA timezone. */
export function getDayOfMonthInTimeZone(date: Date, timeZone = "America/Bogota"): number {
  const day = new Intl.DateTimeFormat("en-US", { timeZone, day: "numeric" }).format(date);
  return Number(day);
}

/**
 * Returns true when the given date is the first Sunday of its month (in timezone).
 */
export function isFirstSundayOfMonth(date: Date, timeZone = "America/Bogota"): boolean {
  if (getDayOfWeekInTimeZone(date, timeZone) !== 0) return false;
  const dayOfMonth = getDayOfMonthInTimeZone(date, timeZone);
  return dayOfMonth >= 1 && dayOfMonth <= 7;
}

/**
 * Determines whether a role applies to a given service.
 * Business rules:
 * - "Cena del Señor" only applies on the first Sunday of the month.
 * - "Ujier 4" applies only on Sunday services (domingos = 4 ujieres; miércoles = 3).
 * All other roles apply to all services by default.
 */
export function roleAppliesToService(params: {
  roleSlug: string;
  serviceStartsAt: Date;
  /** Optional override. If omitted, computed from serviceStartsAt in timeZone. */
  serviceDayOfWeek?: number; // 0=Sunday
  timeZone?: string;
}): boolean {
  const timeZone = params.timeZone ?? "America/Bogota";
  const dayOfWeek = params.serviceDayOfWeek ?? getDayOfWeekInTimeZone(params.serviceStartsAt, timeZone);
  if (isCenaDelSenorRole(params.roleSlug)) {
    return dayOfWeek === 0 && isFirstSundayOfMonth(params.serviceStartsAt, timeZone);
  }
  if (params.roleSlug === "ujier-4") {
    return dayOfWeek === 0;
  }
  return true;
}

export function formatServiceDateTime(date: Date, timeZone = "America/Bogota") {
  const dateFmt = new Intl.DateTimeFormat("es-CO", {
    timeZone,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const timeFmt = new Intl.DateTimeFormat("es-CO", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return {
    fecha: dateFmt.format(date),
    hora: timeFmt.format(date),
  };
}