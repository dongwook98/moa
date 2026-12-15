/** 상단 바에 보여줄 저장 상태(DESIGN.md "저장 상태"). idle이면 아무것도 표시하지 않는다. */
export type SaveStatus = "idle" | "saving" | "saved" | "failed" | "conflict";

/** 마지막 저장 시도의 실패 종류. 다음 저장을 시도할 때까지 유지한다. */
export type SaveError = "failed" | "conflict";

export function deriveSaveStatus({
  pending,
  error,
  dirty,
  savedOnce,
}: {
  pending: boolean;
  error: SaveError | null;
  dirty: boolean;
  savedOnce: boolean;
}): SaveStatus {
  if (pending) return "saving";
  if (error) return error;
  if (savedOnce && !dirty) return "saved";
  return "idle";
}
