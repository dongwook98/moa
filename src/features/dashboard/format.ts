/** 미니 막대의 바닥 높이(%). 기록이 없는 날도 자리가 보이게 둔다. */
const MIN_BAR = 8;

/** 이번 주 최댓값 대비 막대 높이(%) */
export function barHeight(minutes: number, maxMinutes: number): number {
  if (maxMinutes === 0) return MIN_BAR;
  return Math.max(MIN_BAR, Math.round((minutes / maxMinutes) * 100));
}

/** 인사 카드 한 줄(SCREENS §3). dueCount = 오늘 예정 + 지연, 모르면 null */
export function greetingLine(dueCount: number | null): string {
  return dueCount
    ? `오늘 복습할 기록이 ${dueCount}개 있어요`
    : "작은 배움 하나를 함께 모아볼까요?";
}
