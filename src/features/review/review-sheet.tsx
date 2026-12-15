"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";

import { Mascot } from "@/components/mascot/mascot";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiClientError } from "@/lib/api/client";
import { APP_TIMEZONE, todayInTimeZone } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { JournalDetail } from "@/server/services/journal-view";

import {
  defaultReviewPreset,
  formatStudyDate,
  UNDERSTANDING_LABELS,
} from "../journal/format";
import { documentToText } from "../journal/editor-document";
import { CategoryLabel } from "../journal/journal-parts";
import { fetchJournal, journalKeys } from "../journal/queries";
import { completeReview, invalidateAfterReviewChange } from "./queries";
import {
  resolveReviewDate,
  ReviewDatePicker,
  type ReviewChoice,
} from "./review-date-picker";

const MAX_MEMO = 1000;

/**
 * 복습 진행 시트(SCREENS §8, D37). 모바일은 전체 화면, 데스크톱은 넓은 모달.
 * queue를 주면(오늘 탭) 완료 후 남은 기록으로 이어 갈 수 있다.
 */
export function ReviewSheet({
  journalId,
  queue = [],
  onClose,
}: {
  /** null이면 닫힌 상태 */
  journalId: string | null;
  queue?: string[];
  onClose: () => void;
}) {
  const [currentId, setCurrentId] = useState(journalId);
  const [completed, setCompleted] = useState<string[]>([]);
  const [result, setResult] = useState<{ isFirstReview: boolean } | null>(null);

  // 다른 기록으로 다시 열리면 처음부터 시작한다.
  const [openedWith, setOpenedWith] = useState(journalId);
  if (openedWith !== journalId) {
    setOpenedWith(journalId);
    setCurrentId(journalId);
    setCompleted([]);
    setResult(null);
  }

  const nextId =
    queue.find((id) => id !== currentId && !completed.includes(id)) ?? null;

  function handleDone(isFirstReview: boolean) {
    if (!currentId) return;
    setCompleted((prev) => [...prev, currentId]);
    if (isFirstReview || nextId) {
      if (!isFirstReview) toast("완료했어요");
      setResult({ isFirstReview });
      return;
    }
    toast("완료했어요");
    onClose();
  }

  function goNext() {
    setCurrentId(nextId);
    setResult(null);
  }

  return (
    <Dialog
      open={journalId !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className={cn(
          "top-0 left-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0",
          "sm:top-1/2 sm:left-1/2 sm:h-[min(88dvh,860px)] sm:max-w-3xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl",
        )}
      >
        {currentId === null ? null : result ? (
          <ReviewDone
            isFirstReview={result.isFirstReview}
            hasNext={nextId !== null}
            onNext={goNext}
            onClose={onClose}
          />
        ) : (
          <ReviewRun
            key={currentId}
            journalId={currentId}
            onDone={handleDone}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ReviewRun({
  journalId,
  onDone,
}: {
  journalId: string;
  onDone: (isFirstReview: boolean) => void;
}) {
  const ids = useId();
  const queryClient = useQueryClient();
  const { data: journal, isError } = useQuery({
    queryKey: journalKeys.detail(journalId),
    queryFn: () => fetchJournal(journalId),
  });

  const [today] = useState(() => todayInTimeZone(APP_TIMEZONE));
  const [level, setLevel] = useState<number | null>(null);
  const [memo, setMemo] = useState("");
  // 직접 고르기 전에는 지금 이해도에 따라 기본 프리셋을 따라간다.
  const [choice, setChoice] = useState<ReviewChoice | null>(null);
  const [customDate, setCustomDate] = useState(today);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const effectiveChoice = choice ?? defaultReviewPreset(level);
  const mutation = useMutation({
    mutationFn: () =>
      completeReview(journalId, {
        understandingLevel: level,
        memo,
        nextReviewDate: resolveReviewDate(effectiveChoice, customDate, today),
      }),
    onSuccess: ({ isFirstReview }) => {
      void invalidateAfterReviewChange(queryClient);
      onDone(isFirstReview);
    },
    onError: (error) => {
      if (
        error instanceof ApiClientError &&
        error.code === "VALIDATION_FAILED"
      ) {
        setErrors(error.fields);
        setFormError("입력값을 확인해 주세요.");
        return;
      }
      setFormError("저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
    },
  });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (mutation.isPending) return;
    setErrors({});
    setFormError(null);
    mutation.mutate();
  }

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-6 pb-6 sm:px-8 sm:pt-8">
        <div className="mx-auto flex max-w-[680px] flex-col gap-4">
          <div className="flex flex-col gap-2 pr-10">
            <DialogDescription className="text-[13px] text-text-muted">
              복습하기
            </DialogDescription>
            <DialogTitle className="text-[21px] leading-[1.4] font-bold break-words text-text">
              {journal ? (
                journal.title || (
                  <span className="text-text-muted">제목 없음</span>
                )
              ) : (
                <span className="sr-only">기록 불러오는 중</span>
              )}
            </DialogTitle>
            {journal ? (
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-text-muted">
                <CategoryLabel category={journal.category} />
                <span>{formatStudyDate(journal.studyDate)} 학습</span>
              </p>
            ) : null}
          </div>
          {journal ? (
            <ReviewBody content={journal.content} />
          ) : isError ? (
            <p className="text-text-muted">기록을 불러오지 못했어요.</p>
          ) : (
            <div aria-busy className="flex flex-col gap-3">
              <div className="h-5 w-full animate-pulse rounded bg-surface-soft" />
              <div className="h-5 w-5/6 animate-pulse rounded bg-surface-soft" />
              <div className="h-5 w-2/3 animate-pulse rounded bg-surface-soft" />
            </div>
          )}
        </div>
      </div>

      <form
        onSubmit={submit}
        noValidate
        aria-label="복습 결과"
        className="max-h-[60dvh] shrink-0 overflow-y-auto border-t border-border bg-paper px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-h-none sm:px-8"
      >
        <div className="mx-auto flex max-w-[680px] flex-col gap-5">
          {formError ? (
            <p
              role="alert"
              className="rounded-lg bg-danger-bg px-4 py-3 text-sm text-danger"
            >
              {formError}
            </p>
          ) : null}

          <UnderstandingSegment
            name={`${ids}-level`}
            level={level}
            onChange={setLevel}
            error={errors.understandingLevel}
          />

          <div className="flex flex-col gap-2">
            <Label htmlFor={`${ids}-memo`}>
              메모 <span className="font-normal text-text-muted">(선택)</span>
            </Label>
            <Textarea
              id={`${ids}-memo`}
              value={memo}
              onChange={(event) => setMemo(event.target.value)}
              maxLength={MAX_MEMO}
              placeholder="다시 보니 헷갈린 점, 새로 알게 된 점"
              aria-invalid={errors.memo ? true : undefined}
              className="min-h-16 rounded-lg bg-canvas px-3 py-2 text-[15px]"
            />
            {errors.memo ? (
              <p className="text-[13px] text-danger">{errors.memo}</p>
            ) : null}
          </div>

          <ReviewDatePicker
            legend="다음 복습"
            choice={effectiveChoice}
            onChoiceChange={setChoice}
            customDate={customDate}
            onCustomDateChange={setCustomDate}
            today={today}
            endLabel="복습 끝내기"
            error={errors.nextReviewDate}
          />

          <Button
            type="submit"
            disabled={mutation.isPending || !journal}
            aria-busy={mutation.isPending}
            className="relative h-11 w-full"
          >
            <span className={mutation.isPending ? "invisible" : undefined}>
              복습 완료
            </span>
            {mutation.isPending ? (
              <LoaderCircle
                aria-hidden
                className="absolute size-5 animate-spin"
              />
            ) : null}
          </Button>
        </div>
      </form>
    </>
  );
}

/**
 * 읽기 전용 본문. 기록 상세와 같은 방식으로 그린다.
 * TODO(TASK-004 머지 후): 상세처럼 BlockNote 읽기 전용 렌더러(DocumentView)로 바꾼다.
 */
function ReviewBody({ content }: { content: JournalDetail["content"] }) {
  const text = documentToText(content);
  if (text.trim() === "") {
    return <p className="text-text-muted">본문이 없어요.</p>;
  }
  return (
    <p className="text-[16px] leading-[1.8] whitespace-pre-wrap text-text">
      {text}
    </p>
  );
}

/** 지금 이해도 5칸(SCREENS "이해도 표기"). 선택 입력이라 지울 수 있다(D46). */
function UnderstandingSegment({
  name,
  level,
  onChange,
  error,
}: {
  name: string;
  level: number | null;
  onChange: (level: number | null) => void;
  error?: string;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-semibold text-text">
        지금 이해도
      </legend>
      <div className="grid grid-cols-5 gap-1 rounded-lg bg-surface-soft p-1">
        {[1, 2, 3, 4, 5].map((value) => (
          <label
            key={value}
            className={cn(
              "flex h-10 cursor-pointer items-center justify-center rounded-sm text-[15px] text-text-muted tabular-nums transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring",
              level === value && "bg-paper font-semibold text-text shadow-card",
            )}
          >
            <input
              type="radio"
              name={name}
              value={value}
              checked={level === value}
              onChange={() => onChange(value)}
              className="sr-only"
              aria-label={`${value} ${UNDERSTANDING_LABELS[value]}`}
            />
            {value}
          </label>
        ))}
      </div>
      <div className="flex items-center justify-between text-[13px]">
        <span className="text-text-muted">
          {level === null ? "선택 안 함" : UNDERSTANDING_LABELS[level]}
        </span>
        {level !== null ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="text-text-muted underline underline-offset-2"
          >
            지우기
          </button>
        ) : null}
      </div>
      {error ? <p className="text-[13px] text-danger">{error}</p> : null}
    </fieldset>
  );
}

/** 완료 후. 첫 복습이면 모아(축하) 인라인(DESIGN §6.1), 남은 기록이 있으면 이어 가기. */
function ReviewDone({
  isFirstReview,
  hasNext,
  onNext,
  onClose,
}: {
  isFirstReview: boolean;
  hasNext: boolean;
  onNext: () => void;
  onClose: () => void;
}) {
  return (
    <div
      role="status"
      className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-12 text-center"
    >
      {isFirstReview ? <Mascot expression="celebrating" size="lg" /> : null}
      <div className="flex flex-col gap-1">
        <DialogTitle className="text-[21px] font-bold text-text">
          {isFirstReview ? "첫 복습을 마쳤어요!" : "다음 기록도 볼까요?"}
        </DialogTitle>
        <DialogDescription className="text-[15px] text-text-muted">
          {hasNext
            ? "오늘 복습할 기록이 더 있어요."
            : "다시 보면 더 오래 기억에 남아요."}
        </DialogDescription>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {hasNext ? <Button onClick={onNext}>다음 기록 복습</Button> : null}
        <Button variant={hasNext ? "secondary" : "default"} onClick={onClose}>
          닫기
        </Button>
      </div>
    </div>
  );
}
