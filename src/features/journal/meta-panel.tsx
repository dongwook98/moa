"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronRight, CircleAlert } from "lucide-react";
import { useRef, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { categoryQueries } from "@/features/category/queries";
import { useIsMobile } from "@/lib/hooks/use-is-mobile";
import type { CategoryRef } from "@/server/services/journal-view";

import { formatMetaSummary } from "./meta-summary";

/**
 * 기록 폼의 세부 정보 영역(SCREENS §5). 모바일은 요약 줄 + 하단 시트, 그 밖은 패널이다.
 * children은 항상 한 곳에만 마운트한다. 두 벌이면 입력 중인 값과 id가 어긋난다(D86).
 */
export function MetaPanel({
  studyDate,
  categoryId,
  currentCategory,
  durationMinutes,
  understandingLevel,
  hasError,
  open,
  onOpenChange,
  children,
}: {
  studyDate: string;
  categoryId: string | null;
  /** 수정 중인 기록의 분야. 목록을 불러오기 전에도 이름을 보여 주는 데 쓴다. */
  currentCategory?: CategoryRef | null;
  durationMinutes: number | null;
  understandingLevel: number | null;
  hasError: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const isMobile = useIsMobile();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const { data: categories } = useQuery(categoryQueries.list());

  const category =
    categories?.find((item) => item.id === categoryId) ??
    (currentCategory?.id === categoryId ? currentCategory : null);
  const summary = formatMetaSummary({
    studyDate,
    // 고른 분야의 이름을 아직 모르면(목록을 불러오는 중) "미분류"로 보이지 않게 한다.
    categoryName: categoryId === null ? null : (category?.name ?? "분야"),
    durationMinutes,
    understandingLevel,
  });

  return (
    <>
      <Sheet open={isMobile && open} onOpenChange={onOpenChange}>
        <SheetTrigger
          ref={triggerRef}
          className="flex min-h-14 w-full items-center gap-3 rounded-lg bg-paper px-4 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring sm:hidden"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-body font-semibold text-text">세부 정보</span>
            <span className="text-caption break-words text-text-muted">
              {summary}
            </span>
            {hasError ? (
              <span className="inline-flex items-center gap-1 text-caption text-danger">
                <CircleAlert aria-hidden className="size-3.5 shrink-0" />
                확인할 항목이 있어요
              </span>
            ) : null}
          </span>
          <ChevronRight
            aria-hidden
            className="size-5 shrink-0 text-text-muted"
          />
        </SheetTrigger>
        {isMobile ? (
          <SheetContent
            ref={contentRef}
            side="bottom"
            // 닫아도 입력 중인 값(쓰다 만 태그 등)을 지킨다.
            keepMounted
            initialFocus={() =>
              contentRef.current?.querySelector<HTMLElement>(
                '[aria-invalid="true"]',
              ) ?? true
            }
            // 저장 오류로 열렸을 때도 요약 줄로 돌아간다.
            finalFocus={triggerRef}
            className="max-h-[85dvh] gap-0 rounded-t-2xl bg-paper pb-[env(safe-area-inset-bottom)]"
          >
            <SheetHeader className="px-5 pt-5">
              <SheetTitle className="text-card-title font-semibold text-text">
                세부 정보
              </SheetTitle>
            </SheetHeader>
            <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-5 py-2">
              {children}
            </div>
            <SheetFooter className="px-5 pb-5">
              <SheetClose render={<Button className="w-full" />}>
                완료
              </SheetClose>
            </SheetFooter>
          </SheetContent>
        ) : null}
      </Sheet>
      {isMobile ? null : (
        <Card
          as="aside"
          aria-label="세부 정보"
          className="hidden flex-col gap-6 sm:flex lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start"
        >
          {children}
        </Card>
      )}
    </>
  );
}
