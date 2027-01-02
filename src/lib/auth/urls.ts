/** Better Auth 주소를 정하는 데 쓰는 환경 변수. Vercel이 배포마다 VERCEL_* 를 넣는다. */
export type AuthUrlEnv = {
  BETTER_AUTH_URL?: string;
  VERCEL_ENV?: string;
  VERCEL_URL?: string;
  VERCEL_BRANCH_URL?: string;
  VERCEL_PROJECT_PRODUCTION_URL?: string;
};

const https = (host: string | undefined) =>
  host ? `https://${host}` : undefined;

/**
 * Better Auth의 baseURL과 추가로 믿을 Origin을 정한다(D81).
 * - BETTER_AUTH_URL이 있으면 그대로 쓴다(로컬·개인 도메인).
 * - 없으면 프로덕션은 프로젝트 프로덕션 주소, 프리뷰는 브랜치 주소(없으면 배포별 주소).
 * 같은 배포를 배포별 주소(VERCEL_URL)로 열어도 요청이 막히지 않게 그 주소도 믿는다.
 */
export function authUrls(env: AuthUrlEnv): {
  baseURL: string | undefined;
  trustedOrigins: string[];
} {
  let baseURL = env.BETTER_AUTH_URL || undefined;
  if (!baseURL && env.VERCEL_ENV === "production") {
    baseURL = https(env.VERCEL_PROJECT_PRODUCTION_URL);
  }
  if (!baseURL && env.VERCEL_ENV === "preview") {
    baseURL = https(env.VERCEL_BRANCH_URL) ?? https(env.VERCEL_URL);
  }
  const trustedOrigins = [https(env.VERCEL_URL), https(env.VERCEL_BRANCH_URL)]
    .filter((origin): origin is string => origin !== undefined)
    .filter(
      (origin, index, all) =>
        origin !== baseURL && all.indexOf(origin) === index,
    );
  return { baseURL, trustedOrigins };
}
