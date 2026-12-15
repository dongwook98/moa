import Link from "next/link";

import { cn } from "@/lib/utils";

const VIEWS = [
  { key: "list", label: "목록", href: "/journal" },
  { key: "calendar", label: "캘린더", href: "/calendar" },
] as const;

/** 기록 보기 전환 [목록 | 캘린더] (SCREENS §4, §7) */
export function ViewSwitch({ current }: { current: "list" | "calendar" }) {
  return (
    <nav
      aria-label="보기 전환"
      className="inline-flex rounded-[14px] bg-surface-soft"
    >
      {VIEWS.map((view) => (
        <Link
          key={view.key}
          href={view.href}
          aria-current={view.key === current ? "page" : undefined}
          className={cn(
            "inline-flex h-11 items-center rounded-[14px] px-4 text-[15px] text-text-muted transition-colors outline-none hover:text-text focus-visible:ring-2 focus-visible:ring-ring",
            view.key === current && "bg-selected font-semibold text-text",
          )}
        >
          {view.label}
        </Link>
      ))}
    </nav>
  );
}
