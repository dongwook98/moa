import { queryOptions, type QueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api/client";
import type { Paginated } from "@/lib/pagination";
import type {
  JournalInput,
  JournalListQuery,
  JournalPatch,
} from "@/lib/validations/journal";
import type {
  JournalDetail,
  JournalListItem,
} from "@/server/services/journal-view";

import { toSearchParams } from "./list-params";

/** query key. 사용자 ID는 넣지 않는다(docs/API.md §12). 서버 prefetch도 같은 키를 쓴다. */
export const journalKeys = {
  all: ["journals"] as const,
  list: (params: JournalListQuery) => ["journals", "list", params] as const,
  detail: (id: string) => ["journals", "detail", id] as const,
};

export function fetchJournalList(params: JournalListQuery) {
  return apiFetch<Paginated<JournalListItem>>(
    `/api/journals?${toSearchParams(params)}`,
  );
}

export function fetchJournal(id: string) {
  return apiFetch<JournalDetail>(`/api/journals/${id}`);
}

export const journalQueries = {
  list: (params: JournalListQuery) =>
    queryOptions({
      queryKey: journalKeys.list(params),
      queryFn: () => fetchJournalList(params),
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: journalKeys.detail(id),
      queryFn: () => fetchJournal(id),
    }),
};

export function createJournal(input: JournalInput) {
  return apiFetch<{ journal: JournalDetail; isFirstJournal: boolean }>(
    "/api/journals",
    { method: "POST", body: input },
  );
}

export function updateJournal(id: string, patch: JournalPatch) {
  return apiFetch<JournalDetail>(`/api/journals/${id}`, {
    method: "PATCH",
    body: patch,
  });
}

export function deleteJournal(id: string) {
  return apiFetch<void>(`/api/journals/${id}`, { method: "DELETE" });
}

/** 기록 생성·수정·삭제 후 무효화할 데이터(docs/API.md §12) */
const AFFECTED_BY_JOURNAL_CHANGE = [
  "journals",
  "calendar",
  "reviews",
  "dashboard",
  "analytics",
  "categories",
  "tags",
] as const;

export function invalidateAfterJournalChange(queryClient: QueryClient) {
  return Promise.all(
    AFFECTED_BY_JOURNAL_CHANGE.map((key) =>
      queryClient.invalidateQueries({ queryKey: [key] }),
    ),
  );
}
