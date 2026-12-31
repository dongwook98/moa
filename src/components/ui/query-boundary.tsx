"use client";

import { QueryErrorResetBoundary } from "@tanstack/react-query";
import { Suspense, type ReactNode } from "react";
import { ErrorBoundary } from "react-error-boundary";

import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

type QueryBoundaryProps = {
  /** 불러오는 동안 보여 줄 스켈레톤 */
  fallback: ReactNode;
  /** 기본 안내 대신 보여 줄 오류 UI. retry를 부르면 다시 요청한다. */
  renderError?: (retry: () => void) => ReactNode;
  children: ReactNode;
};

/**
 * 조회 영역의 로딩·오류 경계(CONVENTIONS §2.3). 안쪽 컴포넌트가 useSuspenseQuery를 부른다.
 * 조건이 바뀌는 조회는 조건으로 만든 `key`를 준다. Next는 URL 변경을 transition으로 처리해서,
 * key가 없으면 스켈레톤 대신 이전 화면이 남는다(D84).
 */
export function QueryBoundary({
  fallback,
  renderError = (retry) => <LoadError onRetry={retry} />,
  children,
}: QueryBoundaryProps) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary
          onReset={reset}
          fallbackRender={({ resetErrorBoundary }) =>
            renderError(() => resetErrorBoundary())
          }
        >
          <Suspense fallback={fallback}>{children}</Suspense>
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

/** 불러오기 실패 안내. renderError에서 자리를 따로 잡을 때도 이 모양을 쓴다. */
export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <Notice className="flex flex-col items-start gap-3">
      <p>불러오지 못했어요</p>
      <Button variant="secondary" onClick={onRetry}>
        다시 시도
      </Button>
    </Notice>
  );
}
