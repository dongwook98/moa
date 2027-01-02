import { queryOptions, type QueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api/client";
import type { CategoryInput, CategoryPatch } from "@/lib/validations/category";
import type { CategoryListItem } from "@/server/services/category-view";
import type { CategoryRef } from "@/server/services/journal-view";

/** query key. 사용자 ID는 넣지 않는다(docs/API.md §12). 서버 prefetch도 같은 키를 쓴다. */
export const categoryKeys = {
  all: ["categories"] as const,
};

export function fetchCategories() {
  return apiFetch<CategoryListItem[]>("/api/categories");
}

export const categoryQueries = {
  list: () =>
    queryOptions({ queryKey: categoryKeys.all, queryFn: fetchCategories }),
};

export function createCategory(input: CategoryInput) {
  return apiFetch<CategoryRef>("/api/categories", {
    method: "POST",
    body: input,
  });
}

export function updateCategory(id: string, patch: CategoryPatch) {
  return apiFetch<CategoryRef>(`/api/categories/${id}`, {
    method: "PATCH",
    body: patch,
  });
}

export function deleteCategory(id: string) {
  return apiFetch<void>(`/api/categories/${id}`, { method: "DELETE" });
}

/** 분야 생성·수정 후 무효화할 데이터(docs/API.md §12) */
const AFFECTED_BY_CATEGORY_CHANGE = [
  "categories",
  "journals",
  "calendar",
  "analytics",
] as const;

export function invalidateAfterCategoryChange(
  queryClient: QueryClient,
  { deleted = false }: { deleted?: boolean } = {},
) {
  const keys = deleted
    ? [...AFFECTED_BY_CATEGORY_CHANGE, "dashboard"]
    : AFFECTED_BY_CATEGORY_CHANGE;
  return Promise.all(
    keys.map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
  );
}
