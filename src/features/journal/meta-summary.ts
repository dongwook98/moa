import { isISODate } from "@/lib/dates";

import {
  formatDuration,
  formatStudyDate,
  UNDERSTANDING_LABELS,
} from "./format";

/** 세부 정보(메타) 영역에 있는 필드. 모바일에서는 하단 시트 안에 있다(SCREENS §5). */
const META_FIELDS = new Set([
  "studyDate",
  "categoryId",
  "durationMinutes",
  "understandingLevel",
  "tagNames",
  "review",
]);

/** 모바일 "세부 정보" 요약 줄. 입력 중인 값이라 날짜·시간 형식이 틀릴 수 있다. */
export function formatMetaSummary({
  studyDate,
  categoryName,
  durationMinutes,
  understandingLevel,
}: {
  studyDate: string;
  categoryName: string | null;
  durationMinutes: number | null;
  understandingLevel: number | null;
}): string {
  const validDuration =
    durationMinutes === null ||
    (Number.isInteger(durationMinutes) && durationMinutes >= 0);
  return [
    isISODate(studyDate) ? formatStudyDate(studyDate) : "학습일 미입력",
    categoryName ?? "미분류",
    validDuration ? formatDuration(durationMinutes) : "시간 확인 필요",
    understandingLevel === null
      ? "이해도 미입력"
      : UNDERSTANDING_LABELS[understandingLevel],
  ].join(" · ");
}

export function hasMetaErrors(errors: Record<string, string>): boolean {
  return Object.keys(errors).some((field) => META_FIELDS.has(field));
}

/** 제목·본문 오류는 시트에 가려지므로 메타 필드에만 오류가 있을 때 시트를 연다. */
export function shouldOpenMetaSheet(errors: Record<string, string>): boolean {
  const fields = Object.keys(errors);
  return fields.length > 0 && fields.every((field) => META_FIELDS.has(field));
}
