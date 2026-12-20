"use client";

import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { toast } from "sonner";

import { Field, SubmitButton } from "@/components/form/form-parts";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { LogoutButton } from "@/features/auth/logout-button";
import { ApiClientError } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import { NAME_MAX_LENGTH, nameInputSchema } from "@/lib/validations/me";
import type { Me } from "@/server/services/me-view";

import { ChangePasswordDialog, DeleteAccountDialog } from "./account-dialogs";
import { fetchMe, meKeys, updateMyName } from "./queries";

const DEMO_NOTICE = "테스트 계정은 계정 정보를 바꿀 수 없어요.";

/** 설정 화면(SCREENS §10). 섹션 카드를 위에서 아래로 쌓는다. */
export function SettingsView({
  linkedProviders,
}: {
  linkedProviders: string[];
}) {
  const { data: me } = useSuspenseQuery({
    queryKey: meKeys.all,
    queryFn: fetchMe,
  });

  return (
    <div className="flex flex-col gap-4">
      <ProfileSection me={me} />
      <AccountSection me={me} linkedProviders={linkedProviders} />
      {/* 분야 관리 섹션(SCREENS §10-3)은 TASK-006에서 이 자리에 붙인다. */}
      <TrashSection />
      <ThemeSection />
      <Section title="로그아웃">
        <div>
          <LogoutButton />
        </div>
      </Section>
      <DeleteAccountSection me={me} />
    </div>
  );
}

function Section({
  title,
  description,
  tone = "default",
  children,
}: {
  title: string;
  description?: ReactNode;
  tone?: "default" | "danger";
  children: ReactNode;
}) {
  return (
    <Card as="section" aria-label={title} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2
          className={cn(
            "text-card-title font-semibold",
            tone === "danger" ? "text-danger" : "text-text",
          )}
        >
          {title}
        </h2>
        {description ? (
          <p className="text-caption text-text-muted">{description}</p>
        ) : null}
      </div>
      {children}
    </Card>
  );
}

function ProfileSection({ me }: { me: Me }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(me.name);
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: updateMyName,
    onSuccess: (updated) => {
      queryClient.setQueryData(meKeys.all, updated);
      void queryClient.invalidateQueries({ queryKey: meKeys.all });
      setName(updated.name);
      toast("이름을 바꿨어요.");
    },
    onError: (cause) => {
      setError(
        cause instanceof ApiClientError && cause.fields.name
          ? cause.fields.name
          : "저장하지 못했어요. 잠시 후 다시 시도해 주세요.",
      );
    },
  });

  const unchanged = name.trim() === me.name;

  return (
    <Section title="프로필">
      <form
        noValidate
        className="flex flex-col gap-3 sm:flex-row sm:items-start"
        onSubmit={(event) => {
          event.preventDefault();
          if (mutation.isPending || unchanged) return;
          const parsed = nameInputSchema.safeParse({ name });
          if (!parsed.success) {
            setError(parsed.error.issues[0]?.message ?? null);
            return;
          }
          setError(null);
          mutation.mutate(parsed.data);
        }}
      >
        <div className="flex-1">
          <Field
            label="표시 이름"
            name="name"
            autoComplete="nickname"
            maxLength={NAME_MAX_LENGTH}
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={error ?? undefined}
          />
        </div>
        <SubmitButton
          pending={mutation.isPending}
          disabled={unchanged}
          className="sm:mt-6"
        >
          저장
        </SubmitButton>
      </form>
    </Section>
  );
}

const PROVIDERS = [
  { id: "google", label: "Google" },
  { id: "github", label: "GitHub" },
] as const;

function AccountSection({
  me,
  linkedProviders,
}: {
  me: Me;
  linkedProviders: string[];
}) {
  const [changingPassword, setChangingPassword] = useState(false);

  return (
    <Section title="계정" description={me.isDemo ? DEMO_NOTICE : undefined}>
      <dl className="flex flex-col gap-4 text-body">
        <div className="flex flex-col gap-1">
          <dt className="text-caption text-text-muted">이메일</dt>
          <dd className="break-all text-text">{me.email}</dd>
        </div>
        <div className="flex flex-col gap-2">
          <dt className="text-caption text-text-muted">연결된 계정</dt>
          {PROVIDERS.map((provider) => {
            const linked = linkedProviders.includes(provider.id);
            return (
              <dd
                key={provider.id}
                className="flex items-center justify-between gap-3"
              >
                <span className="text-text">{provider.label}</span>
                <span
                  className={cn(
                    "rounded-full px-3 py-1 text-caption",
                    linked
                      ? "bg-success-bg text-success"
                      : "bg-surface-soft text-text-muted",
                  )}
                >
                  {linked ? "연결됨" : "연결 안 됨"}
                </span>
              </dd>
            );
          })}
        </div>
      </dl>
      {me.hasPassword ? (
        <div>
          <Button
            variant="secondary"
            disabled={me.isDemo}
            onClick={() => setChangingPassword(true)}
          >
            비밀번호 변경
          </Button>
          <ChangePasswordDialog
            email={me.email}
            open={changingPassword}
            onOpenChange={setChangingPassword}
          />
        </div>
      ) : null}
    </Section>
  );
}

function TrashSection() {
  return (
    <Section title="휴지통" description="삭제한 기록은 30일 동안 보관돼요">
      <div>
        <Link
          href="/settings/trash"
          className={buttonVariants({ variant: "secondary" })}
        >
          휴지통 열기
        </Link>
      </div>
    </Section>
  );
}

const THEME_OPTIONS = [
  { value: "light", label: "라이트" },
  { value: "dark", label: "다크" },
  { value: "system", label: "시스템" },
] as const;

const subscribeNothing = () => () => {};

function ThemeSection() {
  const { theme, setTheme } = useTheme();
  // 저장된 테마는 브라우저에서만 알 수 있다. 서버 렌더링과 어긋나지 않도록 마운트 뒤에 표시한다.
  const mounted = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  const active = mounted ? (theme ?? "system") : null;

  return (
    <Section title="화면">
      <div
        role="group"
        aria-label="테마"
        className="grid grid-cols-3 gap-1 rounded-lg bg-surface-soft p-1"
      >
        {THEME_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={active === option.value}
            onClick={() => setTheme(option.value)}
            className={cn(
              "min-h-11 rounded-sm px-1 text-caption text-text-muted transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active === option.value &&
                "bg-paper font-semibold text-text shadow-card",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </Section>
  );
}

function DeleteAccountSection({ me }: { me: Me }) {
  const [confirming, setConfirming] = useState(false);

  return (
    <Section
      title="계정 삭제"
      tone="danger"
      description={
        me.isDemo
          ? DEMO_NOTICE
          : "모든 기록과 복습 이력이 바로 삭제되고 되돌릴 수 없어요."
      }
    >
      <div>
        <Button
          className="bg-danger-bg text-danger hover:bg-danger-bg/80"
          disabled={me.isDemo}
          onClick={() => setConfirming(true)}
        >
          계정 삭제
        </Button>
        <DeleteAccountDialog
          email={me.email}
          open={confirming}
          onOpenChange={setConfirming}
        />
      </div>
    </Section>
  );
}

/** 실제 섹션 모양의 스켈레톤(SCREENS §0). */
export function SettingsSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden>
      {[120, 200, 100, 88].map((height) => (
        <Skeleton key={height} className="rounded-xl" style={{ height }} />
      ))}
    </div>
  );
}
