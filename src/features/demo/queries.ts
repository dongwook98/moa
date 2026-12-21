import { apiFetch } from "@/lib/api/client";

/** 테스트 계정으로 로그인한다. 세션 쿠키는 응답으로 설정된다(docs/API.md §3). */
export function startDemoSession() {
  return apiFetch<void>("/api/demo/session", { method: "POST" });
}
