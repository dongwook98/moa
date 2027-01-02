import {
  addDays,
  APP_TIMEZONE,
  isoDateToDbDate,
  toISODateInTimeZone,
  type ISODate,
} from "@/lib/dates";
import type { JournalSummary } from "@/server/services/journal-view";

/** SCREENS.md "이해도 표기" */
export const UNDERSTANDING_LABELS: Record<number, string> = {
  1: "처음 봐요",
  2: "헷갈려요",
  3: "대충 알아요",
  4: "이해했어요",
  5: "설명할 수 있어요",
};

export function formatDuration(minutes: number | null): string {
  if (minutes === null) return "시간 미입력";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}분`;
  return rest === 0 ? `${hours}시간` : `${hours}시간 ${rest}분`;
}

/** 분을 시간·분 입력칸에 넣을 글자로 나눈다. */
export function splitDuration(minutes: number | null): {
  hours: string;
  minutes: string;
} {
  if (minutes === null) return { hours: "", minutes: "" };
  return {
    hours: String(Math.floor(minutes / 60)),
    minutes: String(minutes % 60),
  };
}

/** 시간·분 입력칸의 글자를 분으로 합친다. 둘 다 비면 null, 숫자가 아니면 NaN(Zod 검증에서 걸러진다). */
export function parseDuration(hours: string, minutes: string): number | null {
  if (hours.trim() === "" && minutes.trim() === "") return null;
  return Number(hours || 0) * 60 + Number(minutes || 0);
}

const weekdayFormatter = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "UTC",
  weekday: "short",
});

/** "12월 11일" */
export function formatMonthDay(date: ISODate): string {
  const [, month, day] = date.split("-").map(Number);
  return `${month}월 ${day}일`;
}

/** 복습 시각(UTC ISO)을 KST 달력 날짜 "12월 11일"로 보여 준다. */
export function formatReviewedAt(reviewedAt: string): string {
  return formatMonthDay(
    toISODateInTimeZone(new Date(reviewedAt), APP_TIMEZONE),
  );
}

/**
 * "12월 11일 (금)", withYear면 "2026년 12월 11일 (금)".
 * 달력 날짜는 UTC 자정으로 다뤄 브라우저 시간대와 상관없이 같은 요일을 보여 준다.
 */
export function formatStudyDate(
  date: ISODate,
  { withYear = false }: { withYear?: boolean } = {},
): string {
  const weekday = weekdayFormatter.format(isoDateToDbDate(date));
  const text = `${formatMonthDay(date)} (${weekday})`;
  return withYear ? `${date.slice(0, 4)}년 ${text}` : text;
}

export const REVIEW_PRESETS = [
  { key: "1d", label: "내일" },
  { key: "3d", label: "3일 후" },
  { key: "1w", label: "1주 후" },
  { key: "2w", label: "2주 후" },
  { key: "1m", label: "1달 후" },
] as const;

export type ReviewPreset = (typeof REVIEW_PRESETS)[number]["key"];

/** 새 기록의 기본 복습 프리셋(TECH_SPEC §3.3): 이해도 4~5는 2주 후, 나머지는 3일 후 */
export function defaultReviewPreset(level: number | null): ReviewPreset {
  return level !== null && level >= 4 ? "2w" : "3d";
}

export function reviewPresetDate(
  preset: ReviewPreset,
  today: ISODate,
): ISODate {
  switch (preset) {
    case "1d":
      return addDays(today, 1);
    case "3d":
      return addDays(today, 3);
    case "1w":
      return addDays(today, 7);
    case "2w":
      return addDays(today, 14);
    case "1m": {
      const [year, month, day] = today.split("-").map(Number);
      // 다음 달에 같은 날이 없으면(1월 31일 → 2월) 그 달 마지막 날
      const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
      return new Date(Date.UTC(year, month, Math.min(day, lastDay)))
        .toISOString()
        .slice(0, 10);
    }
  }
}

export type ReviewTone = "none" | "upcoming" | "overdue";

export function reviewStatus(review: JournalSummary["review"]): {
  tone: ReviewTone;
  label: string;
} {
  if (!review) return { tone: "none", label: "복습 없음" };
  if (review.overdueDays > 0) {
    return { tone: "overdue", label: `${review.overdueDays}일 지연` };
  }
  return {
    tone: "upcoming",
    label: `${formatMonthDay(review.nextReviewDate)} 복습`,
  };
}
