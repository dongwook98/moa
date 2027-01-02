import { queryOptions, type QueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api/client";
import type { Paginated } from "@/lib/pagination";
import { invalidateAfterJournalChange } from "@/features/journal/queries";
import type { TrashItem } from "@/server/services/trash-service";

/** query key. 사용자 ID는 넣지 않는다(docs/API.md §12). 서버 prefetch도 같은 키를 쓴다. */
export const trashKeys = {
  all: ["trash"] as const,
  list: (page: number) => ["trash", page] as const,
};

export function fetchTrash(page: number) {
  return apiFetch<Paginated<TrashItem>>(`/api/trash?page=${page}`);
}

export const trashQueries = {
  list: (page: number) =>
    queryOptions({
      queryKey: trashKeys.list(page),
      queryFn: () => fetchTrash(page),
    }),
};

export function restoreFromTrash(id: string) {
  return apiFetch<void>(`/api/trash/${id}/restore`, { method: "POST" });
}

export function purgeFromTrash(id: string) {
  return apiFetch<void>(`/api/trash/${id}`, { method: "DELETE" });
}

export function emptyTrash() {
  return apiFetch<void>("/api/trash", { method: "DELETE" });
}

/** 휴지통 이동·복원·영구 삭제·비우기 후 무효화할 데이터(docs/API.md §12) */
export function invalidateAfterTrashChange(queryClient: QueryClient) {
  return Promise.all([
    invalidateAfterJournalChange(queryClient),
    queryClient.invalidateQueries({ queryKey: trashKeys.all }),
  ]);
}
