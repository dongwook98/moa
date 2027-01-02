import * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        // DESIGN.md §5 입력 필드: paper 배경, border 테두리, radius 14, 높이 48, 포커스 링 2px, 오류 시 danger 테두리
        "h-12 w-full min-w-0 rounded-lg border border-input bg-paper px-4 text-body text-text transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-caption file:font-medium file:text-foreground placeholder:text-text-subtle focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger aria-invalid:focus-visible:ring-danger",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
