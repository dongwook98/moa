// Vercel 빌드 명령(vercel.json buildCommand). 환경별 단계는 src/lib/deploy/build-steps.ts(D81).
import { execSync } from "node:child_process";

import { vercelBuildSteps } from "../src/lib/deploy/build-steps";

for (const step of vercelBuildSteps(process.env.VERCEL_ENV)) {
  console.log(`[vercel-build] ${step}`);
  execSync(`pnpm exec ${step}`, { stdio: "inherit" });
}
