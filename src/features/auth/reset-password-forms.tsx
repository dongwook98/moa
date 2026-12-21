"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import { authClient } from "@/lib/auth/client";

import { authErrorMessage } from "./errors";
import { Field, FormAlert, SubmitButton } from "@/components/form/form-parts";

/** 메일 링크로 들어오면(token) 새 비밀번호 입력, 아니면 재설정 메일 요청. */
export function ResetPasswordFlow() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const expired = searchParams.get("error") !== null;

  if (token && !expired) {
    return (
      <>
        <p className="-mt-6 text-text-muted">
          새로 쓸 비밀번호를 입력해 주세요.
        </p>
        <NewPasswordForm token={token} />
      </>
    );
  }
  return (
    <>
      <p className="-mt-6 text-text-muted">
        가입한 이메일로 재설정 링크를 보내 드려요.
      </p>
      {expired ? (
        <FormAlert>
          링크가 만료됐어요. 재설정 메일을 다시 받아 주세요.
        </FormAlert>
      ) : null}
      <RequestResetForm />
    </>
  );
}

/** 1단계: 이메일 입력. 가입 여부와 무관하게 같은 문구를 보여준다. */
function RequestResetForm() {
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setFormError(null);
    const { error } = await authClient.requestPasswordReset({
      email: String(form.get("email")),
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setPending(false);
    if (error) {
      setFormError(
        authErrorMessage(
          error,
          "메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요.",
        ),
      );
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="flex flex-col gap-6">
        <FormAlert tone="success">
          메일을 보냈어요. 받은편지함에서 링크를 눌러 새 비밀번호를 정해 주세요.
        </FormAlert>
        <BackToLogin />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <form className="flex flex-col gap-4" onSubmit={onSubmit}>
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        <Field
          name="email"
          type="email"
          label="이메일"
          autoComplete="email"
          required
        />
        <SubmitButton pending={pending}>재설정 메일 받기</SubmitButton>
      </form>
      <BackToLogin />
    </div>
  );
}

/** 2단계: 메일 링크로 들어와 새 비밀번호를 정한다. */
function NewPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    password?: string;
    confirm?: string;
  }>({});

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password"));
    const confirm = String(form.get("confirm"));
    const errors: typeof fieldErrors = {};
    if (password.length < 8) errors.password = "8자 이상 입력해 주세요.";
    if (password !== confirm) errors.confirm = "비밀번호가 서로 달라요.";
    setFieldErrors(errors);
    if (errors.password || errors.confirm) return;

    setPending(true);
    setFormError(null);
    const { error } = await authClient.resetPassword({
      newPassword: password,
      token,
    });
    if (error) {
      setFormError(
        authErrorMessage(
          error,
          "비밀번호를 바꾸지 못했어요. 다시 시도해 주세요.",
        ),
      );
      setPending(false);
      return;
    }
    router.replace("/login?reset=done");
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit}>
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <Field
        name="password"
        type="password"
        label="새 비밀번호"
        autoComplete="new-password"
        hint="8자 이상"
        error={fieldErrors.password}
        required
      />
      <Field
        name="confirm"
        type="password"
        label="새 비밀번호 확인"
        autoComplete="new-password"
        error={fieldErrors.confirm}
        required
      />
      <SubmitButton pending={pending}>비밀번호 바꾸기</SubmitButton>
    </form>
  );
}

function BackToLogin() {
  return (
    <Link
      href="/login"
      className="-my-2 inline-flex min-h-11 items-center justify-center self-center text-body text-text-muted underline-offset-4 hover:underline"
    >
      로그인으로 돌아가기
    </Link>
  );
}
