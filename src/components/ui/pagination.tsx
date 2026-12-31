import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import { ParamLink } from "@/components/ui/param-link";
import { cn } from "@/lib/utils";

/** 데스크톱은 페이지 번호, 모바일은 [이전] 1/5 [다음] (SCREENS §4). 링크 주소는 pageHref가 정한다. */
export function Pagination({
  page,
  totalPages,
  pageHref,
}: {
  page: number;
  totalPages: number;
  pageHref: (page: number) => string;
}) {
  if (totalPages <= 1) return null;
  const prev = page > 1 ? page - 1 : null;
  const next = page < totalPages ? page + 1 : null;
  const arrow = (target: number | null, label: string, icon: ReactNode) =>
    target === null ? (
      <span
        aria-disabled
        className={cn(buttonVariants({ variant: "ghost" }), "opacity-40")}
      >
        {icon}
        <span className="sr-only sm:not-sr-only">{label}</span>
      </span>
    ) : (
      <ParamLink
        href={pageHref(target)}
        scrollToTop
        className={buttonVariants({ variant: "ghost" })}
      >
        {icon}
        <span className="sr-only sm:not-sr-only">{label}</span>
      </ParamLink>
    );

  return (
    <nav aria-label="페이지" className="flex items-center justify-center gap-1">
      {arrow(prev, "이전", <ChevronLeft />)}
      <span className="px-3 text-body text-text-muted tabular-nums sm:hidden">
        {page} / {totalPages}
      </span>
      <ol className="hidden items-center gap-1 sm:flex">
        {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
          <li key={n}>
            <ParamLink
              href={pageHref(n)}
              scrollToTop
              aria-current={n === page ? "page" : undefined}
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "w-11 tabular-nums",
                n === page && "bg-selected text-text",
              )}
            >
              {n}
            </ParamLink>
          </li>
        ))}
      </ol>
      {arrow(next, "다음", <ChevronRight />)}
    </nav>
  );
}
