/** 앱 전체의 날짜 기준 시간대. 사용자별 시간대는 P1(docs/decisions.md D20). */
export const APP_TIMEZONE = "Asia/Seoul";

/** "YYYY-MM-DD" 형식의 달력 날짜 */
export type ISODate = string;

const formatters = new Map<string, Intl.DateTimeFormat>();

function dateFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    // en-CA 로케일은 YYYY-MM-DD 형식으로 출력한다.
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** 특정 시각이 주어진 시간대에서 어느 달력 날짜인지 */
export function toISODateInTimeZone(instant: Date, timeZone: string): ISODate {
  return dateFormatter(timeZone).format(instant);
}

/** 주어진 시간대 기준 오늘. 서버(UTC)의 로컬 날짜를 쓰지 않기 위해 항상 이 함수를 거친다. */
export function todayInTimeZone(
  timeZone: string,
  now: Date = new Date(),
): ISODate {
  return toISODateInTimeZone(now, timeZone);
}

// ── 달력 날짜(ISODate) 계산 ──
// 달력 날짜는 시간대가 없는 값이라 UTC 자정으로 고정해 계산한다. 서버 로컬 시간대의 영향을 받지 않는다.

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 실제로 존재하는 "YYYY-MM-DD"인지 */
export function isISODate(value: string): value is ISODate {
  if (!ISO_DATE.test(value)) return false;
  const parsed = isoDateToDbDate(value);
  // 2026-13-01은 Invalid Date, 2026-02-29는 3월 1일로 넘어가므로 왕복 비교로 걸러낸다.
  return !Number.isNaN(parsed.getTime()) && dbDateToISODate(parsed) === value;
}

/** DB의 DATE 컬럼 값(UTC 자정 Date)으로 바꾼다. */
export function isoDateToDbDate(date: ISODate): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

/** DB의 DATE 컬럼 값을 "YYYY-MM-DD"로 바꾼다. */
export function dbDateToISODate(value: Date): ISODate {
  return value.toISOString().slice(0, 10);
}

export function addDays(date: ISODate, days: number): ISODate {
  return dbDateToISODate(
    new Date(isoDateToDbDate(date).getTime() + days * DAY_MS),
  );
}

/** to - from 일수 */
export function daysBetween(from: ISODate, to: ISODate): number {
  return Math.round(
    (isoDateToDbDate(to).getTime() - isoDateToDbDate(from).getTime()) / DAY_MS,
  );
}

// ── 달(ISOMonth) 계산 ──

/** "YYYY-MM" 형식의 달 */
export type ISOMonth = string;

const ISO_MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isISOMonth(value: string): value is ISOMonth {
  return ISO_MONTH.test(value);
}

/** 주어진 시간대 기준 이번 달 */
export function monthInTimeZone(
  timeZone: string,
  now: Date = new Date(),
): ISOMonth {
  return todayInTimeZone(timeZone, now).slice(0, 7);
}

/** 해당 달 1일의 UTC 자정. 월이 넘쳐도 Date.UTC가 연도를 맞춘다. */
function monthStart(month: ISOMonth, offset = 0): Date {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber - 1 + offset, 1));
}

export function addMonths(month: ISOMonth, months: number): ISOMonth {
  return dbDateToISODate(monthStart(month, months)).slice(0, 7);
}

/** 달의 첫날과 마지막 날(포함) */
export function monthRange(month: ISOMonth): { first: ISODate; last: ISODate } {
  const first = dbDateToISODate(monthStart(month));
  return { first, last: addDays(dbDateToISODate(monthStart(month, 1)), -1) };
}

/** 월요일 시작 주 단위 달력. 그 달이 아닌 칸은 null. */
export function monthGrid(month: ISOMonth): (ISODate | null)[][] {
  const { first, last } = monthRange(month);
  // getUTCDay: 일 0 ~ 토 6 → 월요일 시작 칸 번호(월 0 ~ 일 6)
  const leading = (isoDateToDbDate(first).getUTCDay() + 6) % 7;
  const cells: (ISODate | null)[] = Array.from({ length: leading }, () => null);
  for (let date = first; date <= last; date = addDays(date, 1)) {
    cells.push(date);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (ISODate | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** 그 날짜가 속한 주의 월요일(주는 월요일 시작, docs/decisions.md D19) */
export function startOfWeek(date: ISODate): ISODate {
  const day = isoDateToDbDate(date).getUTCDay(); // 0=일 … 6=토
  return addDays(date, -((day + 6) % 7));
}

export function startOfMonth(date: ISODate): ISODate {
  return `${date.slice(0, 8)}01`;
}

export function endOfMonth(date: ISODate): ISODate {
  const value = isoDateToDbDate(date);
  return dbDateToISODate(
    new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + 1, 0)),
  );
}
