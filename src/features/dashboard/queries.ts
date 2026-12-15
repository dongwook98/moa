import { apiFetch } from "@/lib/api/client";
import type { Dashboard } from "@/server/services/dashboard-service";

/** query key. 사용자 ID는 넣지 않는다(docs/API.md §12). 서버 prefetch도 같은 키를 쓴다. */
export const dashboardKeys = {
  all: ["dashboard"] as const,
};

export function fetchDashboard() {
  return apiFetch<Dashboard>("/api/dashboard");
}
