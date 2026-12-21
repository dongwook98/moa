import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

import type { auth } from ".";

export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<typeof auth>()],
});

/**
 * 소셜 로그인 버튼을 보일지. 프리뷰 배포처럼 OAuth를 쓰지 않는 환경에서는 숨긴다(D25).
 * 클라이언트 번들에 값이 박히도록 process.env.NEXT_PUBLIC_* 표기를 그대로 쓴다.
 */
export const OAUTH_ENABLED = process.env.NEXT_PUBLIC_OAUTH_ENABLED === "true";
