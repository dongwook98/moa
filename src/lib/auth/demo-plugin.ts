import type { BetterAuthPlugin } from "better-auth";
import {
  APIError,
  createAuthEndpoint,
  createAuthMiddleware,
  getSessionFromCtx,
} from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";

import { ensureDemoAccount } from "@/server/services/demo-service";

/** Better Auth 안에서의 테스트 계정 로그인 경로. 앱은 POST /api/demo/session으로 부른다. */
export const DEMO_SIGN_IN_PATH = "/demo/sign-in";

/**
 * 테스트 계정이 부를 수 없는 Better Auth 경로(docs/decisions.md D9·D59).
 * 계정 정보 변경·삭제에 더해, 공용 계정이라 다른 리뷰어에게 영향을 주는 세션 종료·계정 연결도 막는다.
 * 경로가 없는 서버 전용 API(setPassword 등)는 여기서 걸리지 않는다. 앱 코드에서 부를 때는 assertNotDemo로 막는다.
 */
const DEMO_BLOCKED_PATHS = [
  "/change-password",
  "/change-email",
  "/delete-user",
  "/link-social",
  "/unlink-account",
  "/revoke-session",
  "/revoke-sessions",
  "/revoke-other-sessions",
  // 공용 계정이라 다른 리뷰어 세션의 IP·User-Agent·토큰이 보인다.
  "/list-sessions",
];

export function isDemoBlockedPath(path: string | undefined) {
  return (
    path !== undefined &&
    DEMO_BLOCKED_PATHS.some((p) => path === p || path.startsWith(`${p}/`))
  );
}

/** 테스트 계정은 표시 이름만 바꿀 수 있다. 프로필 이미지(임의 URL)는 다른 리뷰어에게도 보이므로 막는다. */
function isDemoBlockedUpdate(ctx: { path?: string; body?: unknown }) {
  return (
    ctx.path === "/update-user" &&
    typeof ctx.body === "object" &&
    ctx.body !== null &&
    "image" in ctx.body
  );
}

export const demoAccount = () =>
  ({
    id: "demo-account",
    endpoints: {
      demoSignIn: createAuthEndpoint(
        DEMO_SIGN_IN_PATH,
        { method: "POST" },
        async (ctx) => {
          const userId = await ensureDemoAccount();
          const user = await ctx.context.internalAdapter.findUserById(userId);
          if (!user)
            throw APIError.from("INTERNAL_SERVER_ERROR", {
              code: "INTERNAL",
              message: "테스트 계정을 불러오지 못했어요.",
            });
          const session = await ctx.context.internalAdapter.createSession(
            user.id,
          );
          await setSessionCookie(ctx, { session, user });
          return ctx.json({ ok: true });
        },
      ),
    },
    hooks: {
      before: [
        {
          matcher: (ctx) =>
            isDemoBlockedPath(ctx.path) || isDemoBlockedUpdate(ctx),
          handler: createAuthMiddleware(async (ctx) => {
            const session = await getSessionFromCtx(ctx, {
              disableRefresh: true,
            });
            if (!session?.user.isDemo) return;
            throw APIError.from("FORBIDDEN", {
              code: "DEMO_FORBIDDEN",
              message: "테스트 계정에서는 할 수 없어요.",
            });
          }),
        },
      ],
    },
    // IP마다 1분에 10번. Better Auth rate limit(DB 저장)을 그대로 쓴다. docs/API.md §3
    rateLimit: [
      {
        pathMatcher: (path) => path === DEMO_SIGN_IN_PATH,
        window: 60,
        max: 10,
      },
    ],
  }) satisfies BetterAuthPlugin;
