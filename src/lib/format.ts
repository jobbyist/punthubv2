/**
 * House formatting, identical in every language (decision D12).
 * Money and odds never go through Intl.NumberFormat per locale: Node's rand formatting
 * differs between en-ZA, af-ZA and zu-ZA. Dates and times may use Intl.
 */

const TIME_ZONE = "Africa/Johannesburg";
const NBSP = " ";

function groupThousands(integer: string): string {
  return integer.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}

/** money(1234) -> "R1 234"; money(1234.5) -> "R1 234,50". Whole rand has no cents. */
export function money(amount: number): string {
  if (!Number.isFinite(amount)) return "";
  const negative = amount < 0;
  const cents = Math.round(Math.abs(amount) * 100);
  const rand = Math.floor(cents / 100);
  const rest = cents % 100;
  const body =
    groupThousands(String(rand)) + (rest === 0 ? "" : `,${String(rest).padStart(2, "0")}`);
  return `${negative ? "-" : ""}R${body}`;
}

/** points(1250) -> "1 250". The label ("PuntPoints", "pts") comes from the translation keys. */
export function points(value: number): string {
  if (!Number.isFinite(value)) return "";
  const n = Math.trunc(value);
  return `${n < 0 ? "-" : ""}${groupThousands(String(Math.abs(n)))}`;
}

/** odds(2.1) -> "2.10". Bookmaker decimal point, two places. */
export function odds(value: number): string {
  if (!Number.isFinite(value)) return "";
  return value.toFixed(2);
}

/** pct(0.62) -> "62%". Takes a fraction. */
export function pct(fraction: number, digits = 0): string {
  if (!Number.isFinite(fraction)) return "";
  return `${(fraction * 100).toFixed(digits)}%`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function parts(date: Date) {
  const fmt = new Intl.DateTimeFormat("en-ZA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  });
  const out: Record<string, string> = {};
  for (const p of fmt.formatToParts(date)) out[p.type] = p.value;
  return {
    day: Number(out["day"]),
    month: Number(out["month"]),
    year: Number(out["year"]),
    hour: out["hour"] ?? "00",
    minute: out["minute"] ?? "00",
    weekday:
      DAYS[
        new Date(
          Date.UTC(Number(out["year"]), Number(out["month"]) - 1, Number(out["day"])),
        ).getUTCDay()
      ],
  };
}

/** "Sat 31 Oct 2026" in Africa/Johannesburg. */
export function formatDate(input: Date | string | number): string {
  const p = parts(new Date(input));
  return `${p.weekday} ${p.day} ${MONTHS[p.month - 1]} ${p.year}`;
}

/** "2026-11-21": the calendar day in Africa/Johannesburg, for grouping and "today" checks. */
export function saDayKey(input: Date | string | number): string {
  const p = parts(new Date(input));
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/**
 * "26 Dec" (short) or "26 December" (long), the calendar day in Africa/Johannesburg. Use it for campaign dates:
 * the browser's own time zone shows a midnight-SAST start as the day before for anyone outside SAST.
 */
export function formatDayMonth(
  input: Date | string | number,
  style: "short" | "long" = "short",
): string {
  const p = parts(new Date(input));
  return `${p.day} ${(style === "long" ? MONTHS_LONG : MONTHS)[p.month - 1]}`;
}

/** "Sat 21 Nov" in Africa/Johannesburg (no year), for compact pills. */
export function formatShortDay(input: Date | string | number): string {
  const p = parts(new Date(input));
  return `${p.weekday} ${p.day} ${MONTHS[p.month - 1]}`;
}

/** "17:30 SAST" (24-hour). */
export function formatTime(input: Date | string | number): string {
  const p = parts(new Date(input));
  return `${p.hour}:${p.minute} SAST`;
}

/** "Sat 31 Oct 2026, 17:30 SAST". */
export function formatDateTime(input: Date | string | number): string {
  return `${formatDate(input)}, ${formatTime(input)}`;
}

/** South African numbers in international form: "082 123 4567" -> "+27 82 123 4567". */
export function formatPhone(input: string): string {
  const digits = input.replace(/\D/g, "");
  const national = digits.startsWith("27") ? digits.slice(2) : digits.replace(/^0/, "");
  if (national.length !== 9) return input;
  return `+27 ${national.slice(0, 2)} ${national.slice(2, 5)} ${national.slice(5)}`;
}

/** Units with a sign and two places: +1.10, -2.00, 0.00. Same in every language. */
export function formatUnits(value: number): string {
  if (!Number.isFinite(value)) return "";
  const fixed = Math.abs(value).toFixed(2);
  if (Number(fixed) === 0) return "0.00";
  return `${value > 0 ? "+" : "-"}${fixed}`;
}
