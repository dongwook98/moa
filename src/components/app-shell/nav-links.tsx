"use client";

import {
  CalendarDays,
  ChartColumn,
  House,
  type LucideIcon,
  NotebookPen,
  Plus,
  RotateCcw,
  Settings,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

import { activeNavKey, type NavKey, type TabKey } from "./nav";

export const FOCUS_RING =
  "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-paper";

type NavItem<K> = { key: K; href: string; label: string; icon: LucideIcon };

const SIDEBAR_ITEMS: NavItem<NavKey>[] = [
  { key: "dashboard", href: "/dashboard", label: "대시보드", icon: House },
  { key: "journal", href: "/journal", label: "기록", icon: NotebookPen },
  { key: "calendar", href: "/calendar", label: "캘린더", icon: CalendarDays },
  { key: "review", href: "/review", label: "복습", icon: RotateCcw },
  { key: "analytics", href: "/analytics", label: "분석", icon: ChartColumn },
  { key: "settings", href: "/settings", label: "설정", icon: Settings },
];

const HOME_TAB: NavItem<TabKey> = {
  key: "dashboard",
  href: "/dashboard",
  label: "홈",
  icon: House,
};
const JOURNAL_TAB: NavItem<TabKey> = {
  key: "journal",
  href: "/journal",
  label: "기록",
  icon: NotebookPen,
};
const REVIEW_TAB: NavItem<TabKey> = {
  key: "review",
  href: "/review",
  label: "복습",
  icon: RotateCcw,
};
const ANALYTICS_TAB: NavItem<TabKey> = {
  key: "analytics",
  href: "/analytics",
  label: "분석",
  icon: ChartColumn,
};

/** 현재 경로를 읽는 사이드바 메뉴. 동적 라우트 프리렌더를 막지 않도록 Suspense 안에서 쓴다. */
export function SidebarNav() {
  return <SidebarNavList active={activeNavKey(usePathname(), "sidebar")} />;
}

/** 경로를 알기 전(Suspense fallback)에는 active 없이 그린다. */
export function SidebarNavList({ active }: { active: NavKey | null }) {
  return (
    <ul className="flex flex-col gap-0.5">
      {SIDEBAR_ITEMS.map(({ key, href, label, icon: Icon }) => {
        const current = key === active;
        return (
          <li key={key}>
            <Link
              href={href}
              title={label}
              aria-current={current ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center justify-center gap-3 rounded-md px-3 text-text-muted hover:bg-surface-soft hover:text-text lg:justify-start",
                current &&
                  "bg-selected font-semibold text-text hover:bg-selected",
                FOCUS_RING,
              )}
            >
              <Icon aria-hidden className="size-5 shrink-0" />
              <span className="sr-only lg:not-sr-only">{label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function TabBarNav() {
  return <TabBarNavList active={activeNavKey(usePathname(), "tabbar")} />;
}

export function TabBarNavList({ active }: { active: TabKey | null }) {
  return (
    <ul className="mx-auto flex h-[4.5rem] max-w-md items-center justify-around px-2">
      <TabLink item={HOME_TAB} active={active} />
      <TabLink item={JOURNAL_TAB} active={active} />
      <li>
        <Link
          href="/journal/new"
          aria-label="새 기록"
          aria-current={active === "new" ? "page" : undefined}
          className={cn(
            "flex size-[52px] items-center justify-center rounded-[18px] bg-action text-action-fg hover:bg-action-hover",
            FOCUS_RING,
          )}
        >
          <Plus aria-hidden className="size-6" strokeWidth={2.4} />
        </Link>
      </li>
      <TabLink item={REVIEW_TAB} active={active} />
      <TabLink item={ANALYTICS_TAB} active={active} />
    </ul>
  );
}

function TabLink({
  item: { key, href, label, icon: Icon },
  active,
}: {
  item: NavItem<TabKey>;
  active: TabKey | null;
}) {
  const current = key === active;
  return (
    <li>
      <Link
        href={href}
        aria-current={current ? "page" : undefined}
        className={cn(
          "flex min-h-11 w-16 flex-col items-center justify-center gap-1 rounded-md py-1 text-[12px] text-text-muted",
          current && "font-bold text-text",
          FOCUS_RING,
        )}
      >
        <Icon
          aria-hidden
          className={cn("size-[22px]", current && "text-action")}
        />
        {label}
      </Link>
    </li>
  );
}
