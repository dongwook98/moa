import type { ReactNode } from "react";

type EmptyStateProps = {
  /** <Mascot> 요소. DESIGN §6.1이 허용한 빈 상태에서만 넘긴다. */
  mascot?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  /** 화면의 구역 제목이면 h2 */
  titleAs?: "p" | "h2";
};

/** 보여 줄 데이터가 없을 때의 안내. 모아(선택) · 제목 · 설명 · 다음 행동 */
export function EmptyState({
  mascot,
  title,
  description,
  action,
  titleAs: Title = "p",
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl bg-surface-soft px-6 py-12 text-center">
      {mascot}
      <div className="flex flex-col gap-1">
        <Title className="text-card-title font-semibold text-text">
          {title}
        </Title>
        {description ? (
          <p className="text-body text-text-muted">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
