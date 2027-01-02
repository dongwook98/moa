"use client";

import { LoaderCircle } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type FieldProps = Omit<ComponentProps<typeof Input>, "id"> & {
  label: string;
  error?: string;
  hint?: ReactNode;
};

/** 레이블은 항상 필드 위, 오류는 필드 아래(DESIGN.md §5 입력 필드). */
export function Field({ label, error, hint, ...inputProps }: FieldProps) {
  // cacheComponents는 이전 화면을 숨긴 채 남겨두므로 고정 id를 쓰면 화면 사이에 id가 겹친다.
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...inputProps}
      />
      {error ? (
        <p id={`${id}-error`} className="text-caption text-danger">
          {error}
        </p>
      ) : hint ? (
        <div id={`${id}-hint`} className="text-caption text-text-muted">
          {hint}
        </div>
      ) : null}
    </div>
  );
}

/** 필드 아래 오류 한 줄. 레이블·입력을 직접 배치하는 필드에서 쓴다. */
export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-caption text-danger">{message}</p>;
}

/** 필드가 아닌 폼 전체 오류. 폼 상단에 한 줄로 보여준다(SCREENS.md §2). */
export function FormAlert({
  children,
  tone = "danger",
}: {
  children: ReactNode;
  tone?: "danger" | "success";
}) {
  return (
    <p
      role={tone === "danger" ? "alert" : "status"}
      className={
        tone === "danger"
          ? "rounded-lg bg-danger-bg px-4 py-3 text-body text-danger"
          : "rounded-lg bg-success-bg px-4 py-3 text-body text-success"
      }
    >
      {children}
    </p>
  );
}

/** 제출 중에는 폭을 유지한 채 스피너를 보이고 비활성화한다(중복 제출 방지). */
export function SubmitButton({
  pending,
  disabled = false,
  className = "w-full",
  children,
}: {
  pending: boolean;
  disabled?: boolean;
  /** 폭·색 등. 기본은 폼 폭에 맞춘다. */
  className?: string;
  children: ReactNode;
}) {
  return (
    <Button
      type="submit"
      disabled={pending || disabled}
      aria-busy={pending}
      className={cn("relative", className)}
    >
      <span className={pending ? "invisible" : undefined}>{children}</span>
      {pending ? (
        <LoaderCircle aria-hidden className="absolute size-5 animate-spin" />
      ) : null}
    </Button>
  );
}

export function Divider({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-caption text-text-subtle">
      <span className="h-px flex-1 bg-border" />
      {children}
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}
