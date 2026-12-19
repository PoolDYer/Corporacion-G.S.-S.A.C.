export interface DateRange {
  readonly from: string; // YYYY-MM-DD
  readonly to: string;   // YYYY-MM-DD
}

export interface IClock {
  now(): Date;
  todayLimaIso(): string;
  nowIso(): string;
}

const LIMA_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Lima",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function parseUtcDate(isoDate: string): Date {
  if (!ISO_DATE_REGEX.test(isoDate)) {
    throw new Error(`Fecha ISO inválida: "${isoDate}". Se esperaba YYYY-MM-DD.`);
  }
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(y!, m! - 1, d!));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m! - 1 ||
    date.getUTCDate() !== d
  ) {
    throw new Error(`Fecha calendario inexistente: "${isoDate}".`);
  }
  return date;
}

function formatUtcDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export class LimaClock implements IClock {
  constructor(private readonly nowProvider: () => Date = () => new Date()) {}

  now(): Date {
    return this.nowProvider();
  }

  nowIso(): string {
    return this.now().toISOString();
  }

  todayLimaIso(): string {
    return LIMA_FORMATTER.format(this.now());
  }

  /**
   * Calcula el rango semanal oficial de lunes a domingo (RN-003).
   */
  static weekRangeMonToSun(isoDate: string): DateRange {
    const date = parseUtcDate(isoDate);
    const dayOfWeek = date.getUTCDay(); // 0=Dom, 1=Lun, ..., 6=Sab
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(date);
    monday.setUTCDate(date.getUTCDate() + diffToMonday);
    const sunday = new Date(monday);
    sunday.setUTCDate(monday.getUTCDate() + 6);
    return { from: formatUtcDate(monday), to: formatUtcDate(sunday) };
  }

  /**
   * Calcula el rango del mes calendario completo (RN-003).
   */
  static monthRange(isoDate: string): DateRange {
    const date = parseUtcDate(isoDate);
    const y = date.getUTCFullYear();
    const m = date.getUTCMonth();
    const first = new Date(Date.UTC(y, m, 1));
    const last = new Date(Date.UTC(y, m + 1, 0));
    return { from: formatUtcDate(first), to: formatUtcDate(last) };
  }

  static yearMonth(isoDate: string): string {
    parseUtcDate(isoDate);
    return isoDate.slice(0, 7);
  }
}
