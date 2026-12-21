import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/** 로딩 자리 블록. 크기·라운드는 className으로 채울 내용에 맞춘다(DESIGN §6.2: 로딩에 모아를 쓰지 않는다). */
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("animate-pulse rounded-lg bg-surface-soft", className)}
      {...props}
    />
  );
}
