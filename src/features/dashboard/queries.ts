import { queryOptions } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api/client";
import type { Dashboard } from "@/server/services/dashboard-view";

/** query key. 사용자 ID는 넣지 않는다(docs/API.md §12). 서버 prefetch도 같은 키를 쓴다. */
export const dashboardKeys = {
  all: ["dashboard"] as const,
};

export function fetchDashboard() {
  return apiFetch<Dashboard>("/api/dashboard");
}

export const dashboardQueries = {
  all: () =>
    queryOptions({ queryKey: dashboardKeys.all, queryFn: fetchDashboard }),
};
