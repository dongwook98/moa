import { CATEGORY_COLORS, type CategoryColor } from "@/lib/categories";

/** 새 분야의 기본 색: 아직 쓰지 않은 첫 색. 모두 쓰고 있으면 가장 적게 쓴 색부터 돌려 쓴다. */
export function suggestUnusedColor(
  usedColors: readonly string[],
): CategoryColor {
  const counts = new Map<string, number>();
  for (const color of usedColors) {
    counts.set(color, (counts.get(color) ?? 0) + 1);
  }
  let best: CategoryColor = CATEGORY_COLORS[0];
  let bestCount = Infinity;
  for (const color of CATEGORY_COLORS) {
    const count = counts.get(color) ?? 0;
    if (count < bestCount) {
      best = color;
      bestCount = count;
    }
  }
  return best;
}

/** 색 선택 칸의 접근성 이름 */
export const CATEGORY_COLOR_LABELS: Record<CategoryColor, string> = {
  sage: "세이지",
  peach: "피치",
  honey: "허니",
  sky: "스카이",
  lavender: "라벤더",
  rose: "로즈",
  teal: "틸",
  clay: "클레이",
};
