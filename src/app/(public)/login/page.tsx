import type { Metadata } from "next";
import { Suspense } from "react";

import { LoginForm } from "@/features/auth/login-form";

export const metadata: Metadata = { title: "로그인" };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-[24px] leading-[1.35] font-bold sm:text-[28px]">
        로그인
      </h1>
      {/* next·reset 검색 파라미터를 클라이언트에서 읽으므로 Suspense로 감싼다. */}
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  );
}
