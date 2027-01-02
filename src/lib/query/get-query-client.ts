import {
  QueryCache,
  QueryClient,
  defaultShouldDehydrateQuery,
  isServer,
} from "@tanstack/react-query";

import { createSessionExpiredHandler } from "@/lib/api/session-expired";

import { shouldRetryQuery } from "./retry";

function makeQueryClient(queryCache?: QueryCache) {
  return new QueryClient({
    queryCache,
    defaultOptions: {
      queries: {
        // 서버에서 prefetch한 데이터를 하이드레이션 직후 바로 다시 요청하지 않도록
        staleTime: 60 * 1000,
        // 서버에서 prefetch가 실패하면 useSuspenseQuery가 SSR 중 한 번 더 요청한다. 재시도 대기는 두지 않는다.
        retry: isServer ? false : shouldRetryQuery,
      },
      dehydrate: {
        shouldDehydrateQuery: (query) =>
          defaultShouldDehydrateQuery(query) ||
          query.state.status === "pending",
      },
    },
  });
}

/** 조회가 401이면 로그인 화면으로 보낸다. 변경 401은 화면마다 안내만 한다(TECH_SPEC §6). */
function makeBrowserQueryClient(): QueryClient {
  const client: QueryClient = makeQueryClient(
    new QueryCache({
      onError: createSessionExpiredHandler({
        getLocation: () => window.location,
        clearCache: () => client.clear(),
        // 메모리에 남은 이전 사용자 화면까지 버리도록 문서를 새로 불러온다.
        navigate: (href) => window.location.replace(href),
      }),
    }),
  );
  return client;
}

let browserQueryClient: QueryClient | undefined;

/**
 * 서버: 호출할 때마다 새 클라이언트(요청 간 캐시 공유 금지).
 * 브라우저: 세션 동안 하나. 로그아웃 시 clear() 한다(docs/API.md §12).
 */
export function getQueryClient(): QueryClient {
  if (isServer) return makeQueryClient();
  browserQueryClient ??= makeBrowserQueryClient();
  return browserQueryClient;
}
