import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/** 입력 필드(DESIGN §5)와 같은 모양의 브라우저 기본 select. */
export function NativeSelect({
  className,
  ...props
}: ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "h-12 w-full rounded-lg border border-input bg-paper px-3 text-body text-text outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-danger disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
