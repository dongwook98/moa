import { ApiClientError } from "@/lib/api/client";

const MAX_RETRIES = 1;

/**
 * 조회 재시도 판단(TECH_SPEC §6). 네트워크 오류와 5xx만 1번 다시 시도한다.
 * ApiClientError가 아닌 오류(서버 prefetch의 service 오류 등)는 다시 시도하지 않는다.
 */
export function shouldRetryQuery(failureCount: number, error: unknown) {
  if (failureCount >= MAX_RETRIES) return false;
  if (!(error instanceof ApiClientError)) return false;
  return error.code === "NETWORK" || error.status >= 500;
}
