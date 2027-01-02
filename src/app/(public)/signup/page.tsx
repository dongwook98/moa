import type { Metadata } from "next";

import { SignupForm } from "@/features/auth/signup-form";

export const metadata: Metadata = { title: "계정 만들기" };

export default function SignupPage() {
  return (
    <>
      <h1 className="text-title font-bold">계정 만들기</h1>
      <SignupForm />
    </>
  );
}
