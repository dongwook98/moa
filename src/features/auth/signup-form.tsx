"use client";

import { Check, Circle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { authClient, OAUTH_ENABLED } from "@/lib/auth/client";
import { cn } from "@/lib/utils";

import { authErrorMessage } from "./errors";
import {
  Divider,
  Field,
  FormAlert,
  SubmitButton,
} from "@/components/form/form-parts";
import { OAuthButtons } from "./oauth-buttons";

const MIN_PASSWORD = 8;

export function SignupForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const longEnough = password.length >= MIN_PASSWORD;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!longEnough) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setFormError(null);
    const { error } = await authClient.signUp.email({
      name: String(form.get("name")).trim(),
      email: String(form.get("email")),
      password,
    });
    if (error) {
      setFormError(
        authErrorMessage(
          error,
          "가입하지 못했어요. 입력값을 확인하고 다시 시도해 주세요.",
        ),
      );
      setPending(false);
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <form className="flex flex-col gap-4" onSubmit={onSubmit}>
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        <Field
          name="name"
          label="이름"
          autoComplete="nickname"
          maxLength={30}
          required
        />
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
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          hint={
            <span
              className={cn(
                "inline-flex items-center gap-1",
                longEnough && "text-success",
              )}
            >
              {longEnough ? (
                <Check aria-hidden className="size-4" />
              ) : (
                <Circle aria-hidden className="size-4" />
              )}
              8자 이상{longEnough ? " (충족)" : ""}
            </span>
          }
        />
        <SubmitButton pending={pending}>가입하기</SubmitButton>
      </form>
      {OAUTH_ENABLED ? (
        <>
          <Divider>또는</Divider>
          <OAuthButtons next="/dashboard" />
        </>
      ) : null}
      <p className="text-center text-body text-text-muted">
        이미 계정이 있나요?{" "}
        <Link
          href="/login"
          className="relative font-semibold text-link underline-offset-4 after:absolute after:-inset-x-2 after:-inset-y-4 after:content-[''] hover:underline"
        >
          로그인
        </Link>
      </p>
    </div>
  );
}
