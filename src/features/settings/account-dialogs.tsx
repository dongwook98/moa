"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Field, FormAlert } from "@/components/form/form-parts";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { authErrorMessage } from "@/features/auth/errors";
import { authClient } from "@/lib/auth/client";
import { isSameEmail } from "@/lib/validations/me";

import { deleteMe } from "./queries";

const MIN_PASSWORD_LENGTH = 8;

type PasswordErrors = Partial<
  Record<"currentPassword" | "newPassword" | "confirmPassword" | "form", string>
>;

/** 이메일 가입자의 비밀번호 변경. 바꾸면 다른 기기의 세션을 끝낸다. */
export function ChangePasswordDialog({
  email,
  open,
  onOpenChange,
}: {
  email: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open ? (
          <ChangePasswordForm
            email={email}
            onDone={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ChangePasswordForm({
  email,
  onDone,
}: {
  email: string;
  onDone: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<PasswordErrors>({});

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const currentPassword = String(form.get("currentPassword"));
    const newPassword = String(form.get("newPassword"));
    const confirmPassword = String(form.get("confirmPassword"));

    const next: PasswordErrors = {};
    if (!currentPassword)
      next.currentPassword = "현재 비밀번호를 입력해 주세요.";
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      next.newPassword = `${MIN_PASSWORD_LENGTH}자 이상으로 입력해 주세요.`;
    }
    if (confirmPassword !== newPassword) {
      next.confirmPassword = "새 비밀번호가 서로 달라요.";
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setPending(true);
    const { error } = await authClient.changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions: true,
    });
    setPending(false);
    if (!error) {
      toast("비밀번호를 바꿨어요.");
      onDone();
      return;
    }
    if (error.code === "INVALID_PASSWORD") {
      setErrors({ currentPassword: "현재 비밀번호가 맞지 않아요." });
    } else if (error.code === "PASSWORD_TOO_SHORT") {
      setErrors({
        newPassword: `${MIN_PASSWORD_LENGTH}자 이상으로 입력해 주세요.`,
      });
    } else {
      setErrors({
        form: authErrorMessage(
          error,
          "바꾸지 못했어요. 잠시 후 다시 시도해 주세요.",
        ),
      });
    }
  }

  return (
    <form noValidate className="flex flex-col gap-5" onSubmit={onSubmit}>
      {/* 비밀번호 관리자가 어느 계정의 비밀번호인지 알 수 있게 한다. */}
      <input
        type="email"
        name="username"
        autoComplete="username"
        value={email}
        readOnly
        hidden
      />
      <DialogHeader>
        <DialogTitle className="text-[17px] font-semibold text-text">
          비밀번호 변경
        </DialogTitle>
        <DialogDescription>
          바꾸면 다른 기기에서는 다시 로그인해야 해요.
        </DialogDescription>
      </DialogHeader>
      {errors.form ? <FormAlert>{errors.form}</FormAlert> : null}
      <Field
        label="현재 비밀번호"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        error={errors.currentPassword}
      />
      <Field
        label="새 비밀번호"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        hint={`${MIN_PASSWORD_LENGTH}자 이상`}
        error={errors.newPassword}
      />
      <Field
        label="새 비밀번호 확인"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        error={errors.confirmPassword}
      />
      <DialogFooter>
        <Button
          type="button"
          variant="secondary"
          onClick={onDone}
          disabled={pending}
        >
          취소
        </Button>
        <Button type="submit" disabled={pending} aria-busy={pending}>
          변경
        </Button>
      </DialogFooter>
    </form>
  );
}

/** 계정 삭제 확인. 가입 이메일을 입력해야 [영구 삭제]가 켜진다(SCREENS §10, D23). */
export function DeleteAccountDialog({
  email,
  open,
  onOpenChange,
}: {
  email: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [confirmEmail, setConfirmEmail] = useState("");

  const mutation = useMutation({
    mutationFn: () => deleteMe({ confirmEmail }),
    onSuccess: () => {
      // 다른 사용자의 캐시가 남지 않도록 비운다(API.md §12).
      queryClient.clear();
      toast("계정을 삭제했어요.");
      router.replace("/login");
      router.refresh();
    },
  });

  const matches = isSameEmail(confirmEmail, email);

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (mutation.isPending) return;
        if (!next) {
          setConfirmEmail("");
          mutation.reset();
        }
        onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (matches && !mutation.isPending) mutation.mutate();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>계정을 삭제할까요?</AlertDialogTitle>
            <AlertDialogDescription>
              모든 기록, 분야, 태그, 복습 이력이 바로 삭제돼요. 되돌릴 수
              없어요.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Field
            label={`확인을 위해 ${email}을 입력해 주세요`}
            name="confirmEmail"
            type="email"
            autoComplete="off"
            value={confirmEmail}
            onChange={(event) => setConfirmEmail(event.target.value)}
          />
          {mutation.isError ? (
            <p role="alert" className="text-[13px] text-danger">
              삭제하지 못했어요. 잠시 후 다시 시도해 주세요.
            </p>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel
              variant="secondary"
              disabled={mutation.isPending}
            >
              취소
            </AlertDialogCancel>
            <Button
              type="submit"
              className="bg-danger-bg text-danger hover:bg-danger-bg/80"
              disabled={!matches || mutation.isPending}
              aria-busy={mutation.isPending}
            >
              영구 삭제
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
