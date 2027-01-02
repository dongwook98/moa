import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/** DESIGN §8 페이지 폭. 목록·상세·설정·분석·복습은 default, 대시보드·캘린더·에디터는 wide */
const WIDTHS = {
  narrow: "max-w-narrow",
  default: "max-w-default",
  wide: "max-w-wide",
} as const;

type PageContainerProps = ComponentProps<"main"> & {
  width?: keyof typeof WIDTHS;
};

/** (app) 페이지의 <main>. 폭과 좌우·상하 여백을 한곳에서 정한다. */
export function PageContainer({
  width = "default",
  className,
  ...props
}: PageContainerProps) {
  return (
    <main
      className={cn(
        "mx-auto flex w-full flex-col gap-6 px-5 py-8 sm:py-10",
        WIDTHS[width],
        className,
      )}
      {...props}
    />
  );
}
