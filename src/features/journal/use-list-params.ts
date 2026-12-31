"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";

import type { JournalListQuery } from "@/lib/validations/journal";

import { listHref, parseListParams, withFilters } from "./list-params";

type FilterPatch = Parameters<typeof withFilters>[1];

/**
 * URL의 목록 조건과, 필터를 바꿔 URL에 반영하는 함수.
 * history API로 바꾸면 Next가 useSearchParams를 맞춰 주고, query key가 바뀌어
 * useSuspenseQuery가 Route Handler를 부른다. 서버 컴포넌트를 다시 그리지 않는다.
 */
export function useListParams() {
  const searchParams = useSearchParams();
  const params = useMemo(() => parseListParams(searchParams), [searchParams]);

  const navigate = useCallback(
    (next: JournalListQuery, { replace = false } = {}) => {
      const href = listHref(next);
      if (replace) window.history.replaceState(null, "", href);
      else window.history.pushState(null, "", href);
    },
    [],
  );

  const setFilters = useCallback(
    (patch: FilterPatch, options?: { replace?: boolean }) =>
      navigate(withFilters(params, patch), options),
    [navigate, params],
  );

  return { params, navigate, setFilters };
}

export type SetFilters = ReturnType<typeof useListParams>["setFilters"];
