/** 분야 색 토큰 키(DESIGN §2.5). DB에는 hex가 아니라 이 키를 저장한다. */
export const CATEGORY_COLORS = [
  "sage",
  "peach",
  "honey",
  "sky",
  "lavender",
  "rose",
  "teal",
  "clay",
] as const;

export type CategoryColor = (typeof CATEGORY_COLORS)[number];
