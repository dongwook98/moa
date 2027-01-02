"use client";

import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { ArrowLeft, MoreHorizontal, Pencil, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Mascot } from "@/components/mascot/mascot";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { QueryBoundary } from "@/components/ui/query-boundary";
import { Skeleton } from "@/components/ui/skeleton";
import { ReviewSheet } from "@/features/review/review-sheet";
import { ScheduleDialog } from "@/features/review/schedule-dialog";
import {
  invalidateAfterTrashChange,
  restoreFromTrash,
} from "@/features/trash/queries";
import { mutationErrorMessage } from "@/lib/api/session-expired";
import type { JournalDetail as Journal } from "@/server/services/journal-view";

import { DocumentView } from "./document-view";
import {
  formatDuration,
  formatReviewedAt,
  formatStudyDate,
  UNDERSTANDING_LABELS,
} from "./format";
import { CategoryLabel, Chip, ReviewChip, TagList } from "./journal-parts";
import { deleteJournal, journalQueries } from "./queries";

const DELETE_FAILED_MESSAGE = "삭제하지 못했어요. 잠시 후 다시 시도해 주세요.";

/** SCREENS §6 */
export function JournalDetail({ id }: { id: string }) {
  return (
    <QueryBoundary key={id} fallback={<DetailSkeleton />}>
      <JournalDetailContent id={id} />
    </QueryBoundary>
  );
}

export function DetailSkeleton() {
  return (
    <div aria-busy className="flex flex-col gap-6">
      <Skeleton className="h-11 w-24" />
      <Skeleton className="h-9 w-2/3" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
      </div>
      <Skeleton className="h-40 rounded-xl" />
    </div>
  );
}

function JournalDetailContent({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const { data: journal } = useSuspenseQuery(journalQueries.detail(id));
  const deletedRef = useRef(false);

  // 삭제하면 이 화면이 사라진 뒤에 상세 캐시를 버리고 무효화한다. 화면이 떠 있는 동안
  // 버리거나 무효화하면 삭제된 기록을 다시 요청해 404 오류가 비치기 때문이다.
  useEffect(
    () => () => {
      if (!deletedRef.current) return;
      queryClient.removeQueries({
        queryKey: journalQueries.detail(id).queryKey,
        exact: true,
      });
      void invalidateAfterTrashChange(queryClient);
    },
    [queryClient, id],
  );

  return (
    <article className="flex flex-col gap-6">
      <FirstJournalCelebration />
      <header className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/journal"
            className={buttonVariants({ variant: "ghost", className: "-ml-3" })}
          >
            <ArrowLeft aria-hidden />
            기록
          </Link>
          <div className="flex items-center gap-1">
            <Link
              href={`/journal/${id}/edit`}
              className={buttonVariants({ variant: "secondary" })}
            >
              <Pencil aria-hidden />
              수정
            </Link>
            <MoreMenu
              journal={journal}
              onDeleted={() => {
                deletedRef.current = true;
              }}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-caption text-text-muted">
          <Chip>
            <CategoryLabel category={journal.category} />
          </Chip>
          <time dateTime={journal.studyDate}>
            {formatStudyDate(journal.studyDate, { withYear: true })}
          </time>
          <span className="tabular-nums">
            {formatDuration(journal.durationMinutes)}
          </span>
        </div>
        <h1 className="text-title font-bold break-words">
          {journal.title || <span className="text-text-muted">제목 없음</span>}
        </h1>
        <TagList tags={journal.tags} />
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <UnderstandingCard journal={journal} />
        <ReviewCard journal={journal} />
      </div>

      <section aria-label="본문" className="max-w-narrow">
        <DocumentView content={journal.content} />
      </section>
    </article>
  );
}

function levelText(level: number | null) {
  return level === null ? "미입력" : `${UNDERSTANDING_LABELS[level]}(${level})`;
}

/** "처음 헷갈려요(2) → 지금 이해했어요(4)". 복습 이력이 없으면 처음 값만. */
function UnderstandingCard({ journal }: { journal: Journal }) {
  const { initial, current } = journal.understanding;
  return (
    <Card as="section">
      <h2 className="text-caption text-text-muted">이해도</h2>
      <p className="mt-2 text-body text-text">
        처음 {levelText(initial)}
        {journal.reviewSessions.length > 0 ? (
          <>
            {" "}
            <span aria-label="에서">→</span> 지금 {levelText(current)}
          </>
        ) : null}
      </p>
    </Card>
  );
}

function ReviewCard({ journal }: { journal: Journal }) {
  const [reviewing, setReviewing] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  return (
    <Card as="section">
      <h2 className="text-caption text-text-muted">복습</h2>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-body text-text">
        {journal.review ? (
          <>
            다음 복습 {formatStudyDate(journal.review.nextReviewDate)}
            {journal.review.overdueDays > 0 ? (
              <ReviewChip review={journal.review} />
            ) : null}
          </>
        ) : (
          <span className="text-text-muted">예약된 복습이 없어요</span>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {journal.review ? (
          <>
            <Button onClick={() => setReviewing(true)}>지금 복습하기</Button>
            <Button variant="secondary" onClick={() => setScheduling(true)}>
              일정 변경
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={() => setScheduling(true)}>
            복습 예약하기
          </Button>
        )}
      </div>
      <ReviewSheet
        journalId={reviewing ? journal.id : null}
        onClose={() => setReviewing(false)}
      />
      <ScheduleDialog
        journalId={journal.id}
        currentDate={journal.review?.nextReviewDate ?? null}
        understanding={journal.understanding.current}
        open={scheduling}
        onOpenChange={setScheduling}
      />
      {journal.reviewSessions.length > 0 ? (
        <ul className="mt-4 flex flex-col gap-2 border-t border-border pt-4 text-caption">
          {journal.reviewSessions.map((session) => (
            <li key={session.id} className="flex gap-3">
              <span className="shrink-0 text-text-muted tabular-nums">
                {formatReviewedAt(session.reviewedAt)}
              </span>
              <span className="shrink-0 text-text">
                {levelText(session.understandingLevel)}
              </span>
              {session.memo ? (
                <span className="truncate text-text-muted">{session.memo}</span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}

function MoreMenu({
  journal,
  onDeleted,
}: {
  journal: Journal;
  onDeleted: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="default" aria-label="더 보기">
              <MoreHorizontal aria-hidden />
            </Button>
          }
        />
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            variant="destructive"
            onClick={() => setConfirming(true)}
          >
            <Trash2 aria-hidden />
            삭제
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DeleteDialog
        journal={journal}
        onDeleted={onDeleted}
        open={confirming}
        onOpenChange={setConfirming}
      />
    </>
  );
}

function DeleteDialog({
  journal,
  onDeleted,
  open,
  onOpenChange,
}: {
  journal: Journal;
  onDeleted: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: () => deleteJournal(journal.id),
    onMutate: () => setError(null),
    onError: (cause) =>
      setError(mutationErrorMessage(cause, DELETE_FAILED_MESSAGE)),
    onSuccess: () => {
      // 캐시 정리와 무효화는 화면이 사라질 때 한다(JournalDetailContent).
      onDeleted();
      router.push("/journal");
      toast("휴지통으로 옮겼어요", {
        action: {
          label: "되돌리기",
          onClick: () => {
            // useMutation이 아닌 직접 호출: 목록으로 이동해 이 컴포넌트가 사라진 뒤에도
            // 토스트 액션이 동작해야 한다. 무효화는 휴지통 변경과 같다(API §12).
            restoreFromTrash(journal.id).then(
              () => {
                toast("복원했어요");
                void invalidateAfterTrashChange(queryClient);
              },
              (cause) =>
                toast.error(
                  mutationErrorMessage(
                    cause,
                    "복원하지 못했어요. 휴지통에서 다시 시도해 주세요.",
                  ),
                ),
            );
          },
        },
      });
    },
  });

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (mutation.isPending) return;
        if (!next) setError(null);
        onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>기록을 삭제할까요?</AlertDialogTitle>
          <AlertDialogDescription>
            휴지통으로 옮겨요. 30일이 지나면 영구 삭제돼요.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error ? (
          <p role="alert" className="text-caption text-danger">
            {error}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel variant="secondary" disabled={mutation.isPending}>
            취소
          </AlertDialogCancel>
          <Button
            className="bg-danger-bg text-danger hover:bg-danger-bg/80"
            disabled={mutation.isPending}
            aria-busy={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            삭제
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** 첫 기록 저장 직후(?first=1) 모아 축하 인라인 카드(DESIGN §6.1) */
function FirstJournalCelebration() {
  const searchParams = useSearchParams();
  const [dismissed, setDismissed] = useState(false);
  if (searchParams.get("first") !== "1" || dismissed) return null;
  return (
    <div
      role="status"
      className="flex items-center gap-4 rounded-2xl bg-surface-soft p-5 sm:p-6"
    >
      <Mascot expression="celebrating" size="sm" />
      <div className="flex-1">
        <p className="text-card-title font-semibold text-text">
          첫 기록을 모았어요!
        </p>
        <p className="text-body text-text-muted">
          작은 배움이 쌓이면 큰 성장이 돼요. 정해 둔 날에 다시 만나요.
        </p>
      </div>
      <Button
        variant="ghost"
        aria-label="닫기"
        onClick={() => setDismissed(true)}
      >
        <X aria-hidden />
      </Button>
    </div>
  );
}
