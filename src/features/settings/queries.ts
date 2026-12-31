import { queryOptions } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api/client";
import type { DeleteAccountInput, NameInput } from "@/lib/validations/me";
import type { Me } from "@/server/services/me-view";

/** query key. 사용자 ID는 넣지 않는다(docs/API.md §12). */
export const meKeys = {
  all: ["me"] as const,
};

export function fetchMe() {
  return apiFetch<Me>("/api/me");
}

export const meQueries = {
  all: () => queryOptions({ queryKey: meKeys.all, queryFn: fetchMe }),
};

export function updateMyName(input: NameInput) {
  return apiFetch<Me>("/api/me", { method: "PATCH", body: input });
}

export function deleteMyAccount(input: DeleteAccountInput) {
  return apiFetch<void>("/api/me", { method: "DELETE", body: input });
}
