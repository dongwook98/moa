"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import { DemoSignInButton } from "@/features/demo/demo-sign-in-button";
import { authClient } from "@/lib/auth/client";

import { authErrorMessage, safeNextPath } from "./errors";
import {
  Divider,
  Field,
  FormAlert,
  SubmitButton,
} from "@/components/form/form-parts";
import { OAUTH_ENABLED, OAuthButtons } from "./oauth-buttons";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNextPath(searchParams.get("next"));
  const notice =
    searchParams.get("reset") === "done"
      ? "비밀번호를 바꿨어요. 새 비밀번호로 로그인해 주세요."
      : undefined;
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setFormError(null);
    const { error } = await authClient.signIn.email({
      email: String(form.get("email")),
      password: String(form.get("password")),
    });
    if (error) {
      setFormError(
        authErrorMessage(error, "이메일 또는 비밀번호가 맞지 않아요."),
      );
      setPending(false);
      return;
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      {notice ? <FormAlert tone="success">{notice}</FormAlert> : null}
      <DemoSignInButton next={next} />
      <Divider>또는</Divider>
      {OAUTH_ENABLED ? (
        <>
          <OAuthButtons next={next} />
          <Divider>또는 이메일로</Divider>
        </>
      ) : null}
      <form className="flex flex-col gap-4" onSubmit={onSubmit}>
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        <Field
          name="email"
          type="email"
          label="이메일"
          autoComplete="email"
          required
        />
        <Field
          name="password"
          type="password"
          label="비밀번호"
          autoComplete="current-password"
          required
        />
        <SubmitButton pending={pending}>로그인</SubmitButton>
      </form>
      <div className="flex justify-between text-body">
        <Link
          href="/reset-password"
          className="-my-2 inline-flex min-h-11 items-center text-text-muted underline-offset-4 hover:underline"
        >
          비밀번호를 잊었어요
        </Link>
        <Link
          href="/signup"
          className="-my-2 inline-flex min-h-11 items-center font-semibold text-link underline-offset-4 hover:underline"
        >
          계정 만들기
        </Link>
      </div>
    </div>
  );
}
