"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { Pagination } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { formatStudyDate } from "@/features/journal/format";
import { mutationErrorMessage } from "@/lib/api/session-expired";
import { parseTrashPage } from "@/lib/validations/trash";
import { cn } from "@/lib/utils";
import type { TrashItem } from "@/server/services/trash-service";

import {
  emptyTrash,
  fetchTrash,
  invalidateAfterTrashChange,
  purgeFromTrash,
  restoreFromTrash,
  trashKeys,
} from "./queries";

const DELETE_FAILED_MESSAGE = "삭제하지 못했어요. 잠시 후 다시 시도해 주세요.";

function trashHref(page: number) {
  return page > 1 ? `/settings/trash?page=${page}` : "/settings/trash";
}

/** 설정 > 휴지통(SCREENS §12). 삭제한 기록을 30일 동안 보관한다. */
export function TrashList() {
  const page = parseTrashPage(useSearchParams().get("page"));
  const query = useQuery({
    queryKey: trashKeys.list(page),
    queryFn: () => fetchTrash(page),
    placeholderData: keepPreviousData,
  });
  const { data, isPending, isError, refetch, isPlaceholderData } = query;
  const [emptying, setEmptying] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/settings"
          className={buttonVariants({ variant: "ghost", className: "-ml-3" })}
        >
          <ArrowLeft aria-hidden />
          설정
        </Link>
        <Button
          variant="destructive"
          disabled={!data || data.total === 0}
          onClick={() => setEmptying(true)}
        >
          휴지통 비우기
        </Button>
      </div>
      <p className="text-caption text-text-muted">
        삭제한 기록은 30일 동안 보관돼요.
      </p>
      {isPending ? (
        <TrashListSkeleton />
      ) : isError ? (
        <Notice className="flex flex-col items-start gap-3">
          <p className="text-text">휴지통을 불러오지 못했어요.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className={buttonVariants({ variant: "secondary" })}
          >
            다시 시도
          </button>
        </Notice>
      ) : data.total === 0 ? (
        // 마스코트는 에셋이 준비되면 DESIGN §6.1에 자리를 더하고 붙인다.
        <EmptyState title="휴지통이 비어 있어요" />
      ) : (
        <div
          className={cn(
            "flex flex-col gap-6 transition-opacity",
            isPlaceholderData && "opacity-60",
          )}
        >
          {data.items.length === 0 ? (
            <Notice as="p" className="text-text-muted">
              이 페이지에는 기록이 없어요.{" "}
              <Link href={trashHref(1)} className="text-link underline">
                첫 페이지로
              </Link>
            </Notice>
          ) : (
            <ul className="flex flex-col gap-3">
              {data.items.map((item) => (
                <li key={item.id}>
                  <TrashRow item={item} />
                </li>
              ))}
            </ul>
          )}
          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            pageHref={trashHref}
          />
        </div>
      )}
      <EmptyTrashDialog open={emptying} onOpenChange={setEmptying} />
    </div>
  );
}

function daysLeftText(daysLeft: number) {
  return daysLeft <= 0 ? "오늘 삭제 예정" : `${daysLeft}일 남음`;
}

function TrashRow({ item }: { item: TrashItem }) {
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const restore = useMutation({
    mutationFn: () => restoreFromTrash(item.id),
    onSuccess: () => {
      toast("복원했어요");
      void invalidateAfterTrashChange(queryClient);
    },
    onError: (cause) =>
      toast.error(
        mutationErrorMessage(
          cause,
          "복원하지 못했어요. 잠시 후 다시 시도해 주세요.",
        ),
      ),
  });

  return (
    <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-card-title font-semibold break-words text-text">
          {item.title || <span className="text-text-muted">제목 없음</span>}
        </p>
        <p className="text-caption text-text-muted">
          <time dateTime={item.studyDate}>
            {formatStudyDate(item.studyDate, { withYear: true })}
          </time>
          {" · "}
          <span className="tabular-nums">{daysLeftText(item.daysLeft)}</span>
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button
          variant="secondary"
          disabled={restore.isPending}
          aria-busy={restore.isPending}
          onClick={() => restore.mutate()}
        >
          복원
        </Button>
        <Button variant="destructive" onClick={() => setConfirming(true)}>
          영구 삭제
        </Button>
      </div>
      <PurgeDialog item={item} open={confirming} onOpenChange={setConfirming} />
    </Card>
  );
}

function PurgeDialog({
  item,
  open,
  onOpenChange,
}: {
  item: TrashItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: () => purgeFromTrash(item.id),
    onMutate: () => setError(null),
    onError: (cause) =>
      setError(mutationErrorMessage(cause, DELETE_FAILED_MESSAGE)),
    onSuccess: () => {
      onOpenChange(false);
      toast("영구 삭제했어요");
      void invalidateAfterTrashChange(queryClient);
    },
  });

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setError(null);
        onOpenChange(next);
      }}
      title="기록을 영구 삭제할까요?"
      description="이 기록과 복습 이력이 영구 삭제돼요. 되돌릴 수 없어요."
      confirmLabel="영구 삭제"
      pending={mutation.isPending}
      error={error}
      onConfirm={() => mutation.mutate()}
    />
  );
}

function EmptyTrashDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: emptyTrash,
    onMutate: () => setError(null),
    onError: (cause) =>
      setError(mutationErrorMessage(cause, DELETE_FAILED_MESSAGE)),
    onSuccess: () => {
      onOpenChange(false);
      toast("휴지통을 비웠어요");
      void invalidateAfterTrashChange(queryClient);
    },
  });

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setError(null);
        onOpenChange(next);
      }}
      title="휴지통을 비울까요?"
      description="휴지통의 모든 기록과 복습 이력이 영구 삭제돼요. 되돌릴 수 없어요."
      confirmLabel="휴지통 비우기"
      pending={mutation.isPending}
      error={error}
      onConfirm={() => mutation.mutate()}
    />
  );
}

function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  pending,
  error,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  pending: boolean;
  error: string | null;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {error ? (
          <p role="alert" className="text-caption text-danger">
            {error}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel variant="secondary" disabled={pending}>
            취소
          </AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={pending}
            aria-busy={pending}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function TrashListSkeleton() {
  return (
    <ul aria-busy className="flex flex-col gap-3">
      {[0, 1, 2].map((i) => (
        <li key={i}>
          <Skeleton className="h-24 rounded-xl" />
        </li>
      ))}
    </ul>
  );
}
