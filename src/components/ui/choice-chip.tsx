import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** 여러 개 중 하나를 고르는 칩. 고른 상태는 aria-pressed로도 알린다. */
export function ChoiceChip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex h-9 items-center rounded-full px-3 text-caption touch-target transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected
          ? "bg-selected font-semibold text-text"
          : "bg-surface-soft text-text-muted hover:text-text",
      )}
    >
      {children}
    </button>
  );
}
