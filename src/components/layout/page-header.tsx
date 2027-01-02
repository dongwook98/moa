import type { ReactNode } from "react";

type PageHeaderProps = {
  title: ReactNode;
  /** 제목 바로 옆 (예. 목록 | 캘린더 전환) */
  beside?: ReactNode;
  /** 오른쪽 끝 (예. 새 기록 버튼) */
  actions?: ReactNode;
};

/** 페이지 제목 줄. Page Title은 모바일 24px, sm부터 28px(DESIGN §3). */
export function PageHeader({ title, beside, actions }: PageHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <h1 className="text-title font-bold">{title}</h1>
        {beside}
      </div>
      {actions}
    </div>
  );
}
