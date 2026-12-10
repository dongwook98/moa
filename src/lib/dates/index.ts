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
