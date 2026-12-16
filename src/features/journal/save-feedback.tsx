"use client";

import { Check, CircleAlert, LoaderCircle, TriangleAlert } from "lucide-react";
import { useState } from "react";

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

import type { SaveStatus } from "./save-status";

/** 상단 바 저장 상태(DESIGN.md "저장 상태 표시"). 실패는 다시 시도 버튼으로 보여준다. */
export function SaveStatusIndicator({
  status,
  onRetry,
}: {
  status: SaveStatus;
  onRetry: () => void;
}) {
  return (
    <span role="status" className="text-caption">
      {status === "saving" ? (
        <span className="inline-flex items-center gap-1 text-text-muted">
          <LoaderCircle aria-hidden className="size-3.5 animate-spin" />
          저장 중…
        </span>
      ) : status === "saved" ? (
        <span className="inline-flex items-center gap-1 text-success">
          <Check aria-hidden className="size-3.5" />
          저장됨
        </span>
      ) : status === "failed" ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-11 items-center gap-1 text-danger underline-offset-2 hover:underline"
        >
          <CircleAlert aria-hidden className="size-3.5" />
          저장 실패 · 다시 시도
        </button>
      ) : status === "conflict" ? (
        <span className="inline-flex items-center gap-1 text-warning">
          <TriangleAlert aria-hidden className="size-3.5" />
          다른 곳에서 수정됨
        </span>
      ) : null}
    </span>
  );
}

/** 미저장 변경이 있을 때 앱 안 이동 확인(SCREENS §5 "이탈") */
export function LeaveConfirmDialog({
  open,
  onLeave,
  onStay,
}: {
  open: boolean;
  onLeave: () => void;
  onStay: () => void;
}) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onStay();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>저장하지 않고 나갈까요?</AlertDialogTitle>
          <AlertDialogDescription>
            저장하지 않은 내용은 사라져요.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="secondary" onClick={onLeave}>
            나가기
          </Button>
          <AlertDialogCancel variant="default">계속 쓰기</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * 저장 충돌(409) 안내(SCREENS §5 "충돌"). 덮어쓰기는 제공하지 않는다(D35).
 * 닫으면 지금 내용을 그대로 두고, 다시 저장하면 또 충돌로 안내된다.
 */
export function ConflictDialog({
  open,
  onOpenChange,
  textToCopy,
  onLoadLatest,
  loading,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  textToCopy: string;
  onLoadLatest: () => void;
  loading: boolean;
}) {
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");

  async function copyMine() {
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (loading) return;
        setCopy("idle");
        onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>다른 곳에서 먼저 수정됐어요</AlertDialogTitle>
          <AlertDialogDescription>
            최신 내용을 불러오면 지금 쓴 내용은 사라져요. 필요하면 먼저 복사해
            두세요.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {copy === "copied" ? (
          <p role="status" className="text-caption text-success">
            본문을 복사했어요.
          </p>
        ) : copy === "failed" ? (
          <p role="alert" className="text-caption text-danger">
            복사하지 못했어요. 창을 닫고 본문을 직접 선택해 복사해 주세요.
          </p>
        ) : null}
        <AlertDialogFooter>
          <Button
            variant="secondary"
            disabled={loading}
            onClick={() => void copyMine()}
          >
            내 내용 복사
          </Button>
          <Button disabled={loading} aria-busy={loading} onClick={onLoadLatest}>
            최신 내용 불러오기
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
