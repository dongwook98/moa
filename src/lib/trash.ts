import {
  addDays,
  daysBetween,
  toISODateInTimeZone,
  todayInTimeZone,
  type ISODate,
} from "@/lib/dates";

/** 휴지통 보관 기간(일). docs/decisions.md D75 */
export const TRASH_RETENTION_DAYS = 30;

/**
 * 휴지통에서 영구 삭제되기까지 남은 일수. 삭제한 날(timeZone 기준 날짜)이 30일이고,
 * 하루가 지날 때마다 1씩 줄어든다. 0이면 오늘까지 보관, 음수면 정리 대상이다.
 */
export function trashDaysLeft(
  deletedAt: Date,
  timeZone: string,
  now: Date = new Date(),
): number {
  const elapsed = daysBetween(
    toISODateInTimeZone(deletedAt, timeZone),
    todayInTimeZone(timeZone, now),
  );
  return TRASH_RETENTION_DAYS - elapsed;
}

/** timeZone에서 그 날짜가 시작되는 시각(자정) */
export function startOfDayInTimeZone(date: ISODate, timeZone: string): Date {
  const guess = new Date(`${date}T00:00:00.000Z`);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(guess);
  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  // guess 시각을 timeZone의 벽시계로 읽은 값과 guess의 차이가 UTC 오프셋이다.
  const wallAsUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  return new Date(guess.getTime() - (wallAsUtc - guess.getTime()));
}

/**
 * 이 시각보다 먼저 삭제한 기록이 정리 대상(남은 일수 < 0)이다:
 * 삭제 날짜 + 30일 < 오늘 ⇔ 삭제 날짜 < 오늘 − 30일.
 */
export function trashPurgeBefore(
  timeZone: string,
  now: Date = new Date(),
): Date {
  const cutoff = addDays(todayInTimeZone(timeZone, now), -TRASH_RETENTION_DAYS);
  return startOfDayInTimeZone(cutoff, timeZone);
}
