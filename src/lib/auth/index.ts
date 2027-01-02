import { prismaAdapter } from "better-auth/adapters/prisma";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";

import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { resetPasswordEmail, verifyEmailEmail } from "@/lib/email/templates";

import { demoAccount } from "./demo-plugin";
import { authUrls } from "./urls";

// 키가 설정된 OAuth 공급자만 켠다. 로컬·CI는 키 없이 이메일 로그인만 쓴다.
function socialProviders() {
  const providers: Parameters<typeof betterAuth>[0]["socialProviders"] = {};
  const {
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GITHUB_CLIENT_ID,
    GITHUB_CLIENT_SECRET,
  } = process.env;
  if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) {
    providers.google = {
      clientId: GOOGLE_CLIENT_ID,
      clientSecret: GOOGLE_CLIENT_SECRET,
    };
  }
  if (GITHUB_CLIENT_ID && GITHUB_CLIENT_SECRET) {
    providers.github = {
      clientId: GITHUB_CLIENT_ID,
      clientSecret: GITHUB_CLIENT_SECRET,
    };
  }
  return providers;
}

// 프리뷰처럼 주소가 배포마다 바뀌는 환경은 Vercel 변수에서 주소를 정한다(D81).
const { baseURL, trustedOrigins } = authUrls({
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
  VERCEL_ENV: process.env.VERCEL_ENV,
  VERCEL_URL: process.env.VERCEL_URL,
  VERCEL_BRANCH_URL: process.env.VERCEL_BRANCH_URL,
  VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL,
});

export const auth = betterAuth({
  baseURL,
  trustedOrigins,
  database: prismaAdapter(db, { provider: "postgresql", transaction: true }),
  advanced: {
    database: { generateId: "uuid" },
  },
  user: {
    additionalFields: {
      // 테스트 계정 여부. 가입 요청으로는 바꿀 수 없다(input: false). docs/decisions.md D9
      isDemo: { type: "boolean", defaultValue: false, input: false },
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
    // 이메일 인증 전에도 사용할 수 있다(soft). D7
    requireEmailVerification: false,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail(resetPasswordEmail(user.email, url));
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail(verifyEmailEmail(user.email, url));
    },
  },
  socialProviders: socialProviders(),
  account: {
    // 이메일이 검증된 공급자는 같은 이메일 계정에 자동 연결한다. D8
    // Better Auth 기본값에 따라 기존 계정도 이메일 인증을 마친 경우에만 연결한다. D39
    accountLinking: { enabled: true, trustedProviders: ["google", "github"] },
  },
  rateLimit: {
    // 기본값은 production에서만 켜진다. 개발·테스트에서도 같은 동작을 확인하도록 항상 켠다.
    enabled: true,
    // 서버리스 인스턴스 간에 공유되도록 DB에 기록한다.
    storage: "database",
  },
  // nextCookies는 Set-Cookie를 Next 응답에 옮기므로 마지막에 둔다.
  plugins: [demoAccount(), nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
export type CurrentUser = Session["user"];
