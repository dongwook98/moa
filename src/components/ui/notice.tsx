import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

type NoticeProps = ComponentProps<"div"> & {
  as?: "div" | "p" | "aside";
};

/** surface-soft 배경의 안내 블록. 불러오기 실패·도움말처럼 카드보다 한 단계 가라앉은 내용 */
export function Notice({ as: Tag = "div", className, ...props }: NoticeProps) {
  return (
    <Tag
      className={cn("rounded-xl bg-surface-soft p-6 text-text", className)}
      {...props}
    />
  );
}
