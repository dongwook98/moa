import { formatDuration, formatStudyDate } from "@/features/journal/format";
import type { AnalyticsPreset } from "@/lib/validations/analytics";
import type { DateRange } from "@/lib/analytics-period";
import type { Analytics } from "@/server/services/analytics-aggregate";

/** 분석 화면 표시 규칙(SCREENS §9). 증감률과 0 나누기는 클라이언트에서 계산한다(API §8). */

export const PRESET_OPTIONS: { value: AnalyticsPreset; label: string }[] = [
  { value: "week", label: "이번 주" },
  { value: "month", label: "이번 달" },
  { value: "30d", label: "최근 30일" },
  { value: "custom", label: "직접 선택" },
];

const PERIOD_SUBJECT: Record<AnalyticsPreset, string> = {
  week: "이번 주",
  month: "이번 달",
  "30d": "최근 30일",
  custom: "이 기간",
};

export const COMPARE_LABEL: Record<AnalyticsPreset, string> = {
  week: "지난주 대비",
  month: "지난달 대비",
  "30d": "이전 30일 대비",
  custom: "이전 기간 대비",
};

export type Change = { text: string; trend: "up" | "down" | "flat" | "none" };

/** 이전 값 대비 증감률(정수 %). 이전 값이 0이면 비교할 수 없어 "-". */
export function changeOf(current: number, previous: number): Change {
  if (previous === 0) return { text: "-", trend: "none" };
  const percent = Math.round(((current - previous) / previous) * 100);
  if (percent > 0) return { text: `+${percent}%`, trend: "up" };
  if (percent < 0) return { text: `${percent}%`, trend: "down" };
  return { text: "0%", trend: "flat" };
}

export function formatRange({ from, to }: DateRange): string {
  const withYear = from.slice(0, 4) !== to.slice(0, 4);
  if (from === to) return formatStudyDate(from);
  return `${formatStudyDate(from, { withYear })} – ${formatStudyDate(to, { withYear })}`;
}

/** 이름 끝 글자의 받침에 맞는 서술격 조사. 한글이 아니면 "예요". */
export function copula(word: string): "예요" | "이에요" {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const isHangul = code >= 0 && code <= 11171;
  return isHangul && code % 28 !== 0 ? "이에요" : "예요";
}

/** 차트 대신 읽을 수 있는 텍스트 요약(DESIGN §10). 기록이 1개 이상일 때 쓴다. */
export function summarize(preset: AnalyticsPreset, data: Analytics): string {
  const { totals, byCategory } = data;
  const subject = `${PERIOD_SUBJECT[preset]} ${totals.studyDays}일 동안`;
  if (totals.minutes === 0) {
    return `${subject} 기록 ${totals.count}개를 남겼어요.`;
  }
  const top = byCategory[0];
  const name = top.category?.name ?? "미분류";
  return `${subject} ${formatDuration(totals.minutes)} 공부했어요. 가장 많이 공부한 분야는 ${name}(${formatDuration(top.minutes)})${copula(name)}.`;
}
