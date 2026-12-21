"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { cn } from "@/lib/utils";

/**
 * 사이드바 하단의 라이트·다크 전환(DESIGN §7). 시스템 선택은 설정 페이지에서 한다.
 * 서버는 현재 테마를 모르므로 아이콘과 이름을 html의 `.dark` 클래스(CSS)로 고른다.
 * 그래야 하이드레이션 불일치와 첫 렌더 깜빡임이 없다.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className={cn(
        "flex size-11 items-center justify-center rounded-lg bg-surface-soft text-text hover:bg-selected",
        className,
      )}
    >
      <Moon aria-hidden className="size-5 dark:hidden" />
      <Sun aria-hidden className="hidden size-5 dark:block" />
      <span className="sr-only dark:hidden">다크 모드로 전환</span>
      <span className="sr-only hidden dark:inline">라이트 모드로 전환</span>
    </button>
  );
}
