import type { Metadata } from "next";
import { Suspense } from "react";

import { ResetPasswordFlow } from "@/features/auth/reset-password-forms";

export const metadata: Metadata = { title: "비밀번호 재설정" };

export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="text-[24px] leading-[1.35] font-bold sm:text-[28px]">
        비밀번호 재설정
      </h1>
      {/* 메일 링크의 token을 클라이언트에서 읽으므로 Suspense로 감싼다. */}
      <Suspense>
        <ResetPasswordFlow />
      </Suspense>
    </>
  );
}
