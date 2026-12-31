/**
 * Vercel 빌드에서 차례로 돌릴 명령(D81). 빌드가 DB를 바꾸는 건 Vercel 배포에서만이다.
 * - production·preview: 그 환경의 DB(프리뷰는 develop의 Neon 브랜치, D88)에 마이그레이션을 적용한다.
 * - preview: 테스트 계정을 시드한다. 프리뷰에는 리셋 Cron이 없다(D25).
 */
export function vercelBuildSteps(vercelEnv: string | undefined): string[] {
  if (vercelEnv === "production")
    return ["prisma migrate deploy", "next build"];
  if (vercelEnv === "preview") {
    return ["prisma migrate deploy", "prisma db seed", "next build"];
  }
  return ["next build"];
}
