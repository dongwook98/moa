"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiClientError } from "@/lib/api/client";
import { mutationErrorMessage } from "@/lib/api/session-expired";
import { APP_TIMEZONE, todayInTimeZone, type ISODate } from "@/lib/dates";

import { defaultReviewPreset } from "../journal/format";
import {
  deleteReviewSchedule,
  invalidateAfterReviewChange,
  setReviewSchedule,
} from "./queries";
import {
  resolveReviewDate,
  ReviewDatePicker,
  type ReviewChoice,
} from "./review-date-picker";

/**
 * 기록 상세의 [일정 변경]·[복습 예약하기](SCREENS §6). 일정이 있으면 "안 함"으로 지울 수 있다.
 */
export function ScheduleDialog({
  journalId,
  currentDate,
  understanding,
  open,
  onOpenChange,
}: {
  journalId: string;
  /** 지금 일정. 없으면 null */
  currentDate: ISODate | null;
  /** 기본 프리셋을 고를 현재 이해도 */
  understanding: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open ? (
          <ScheduleForm
            journalId={journalId}
            currentDate={currentDate}
            understanding={understanding}
            onDone={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ScheduleForm({
  journalId,
  currentDate,
  understanding,
  onDone,
}: {
  journalId: string;
  currentDate: ISODate | null;
  understanding: number | null;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [today] = useState(() => todayInTimeZone(APP_TIMEZONE));
  // 지금 일정이 있으면 그 날짜에서 시작한다(지난 날짜면 오늘).
  const [choice, setChoice] = useState<ReviewChoice>(
    currentDate ? "custom" : defaultReviewPreset(understanding),
  );
  const [customDate, setCustomDate] = useState(
    currentDate && currentDate >= today ? currentDate : today,
  );
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async (date: ISODate | null) => {
      if (date === null) await deleteReviewSchedule(journalId);
      else await setReviewSchedule(journalId, date);
    },
    onSuccess: (_, date) => {
      void invalidateAfterReviewChange(queryClient);
      toast(
        date === null
          ? "복습 일정을 지웠어요."
          : currentDate
            ? "복습 일정을 바꿨어요."
            : "복습을 예약했어요.",
      );
      onDone();
    },
    onError: (cause) => {
      setError(
        cause instanceof ApiClientError && cause.fields.nextReviewDate
          ? cause.fields.nextReviewDate
          : mutationErrorMessage(
              cause,
              "저장하지 못했어요. 잠시 후 다시 시도해 주세요.",
            ),
      );
    },
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (mutation.isPending) return;
        setError(null);
        mutation.mutate(resolveReviewDate(choice, customDate, today));
      }}
    >
      <DialogHeader>
        <DialogTitle className="text-card-title font-semibold text-text">
          {currentDate ? "복습 일정 변경" : "복습 예약하기"}
        </DialogTitle>
        <DialogDescription>
          정해 둔 날에 복습 목록에 다시 보여 드려요.
        </DialogDescription>
      </DialogHeader>
      <ReviewDatePicker
        legend="다음 복습"
        choice={choice}
        onChoiceChange={setChoice}
        customDate={customDate}
        onCustomDateChange={setCustomDate}
        today={today}
        endLabel={currentDate ? "안 함" : undefined}
        error={error ?? undefined}
      />
      <DialogFooter>
        <Button
          type="button"
          variant="secondary"
          onClick={onDone}
          disabled={mutation.isPending}
        >
          취소
        </Button>
        <Button
          type="submit"
          disabled={mutation.isPending}
          aria-busy={mutation.isPending}
        >
          저장
        </Button>
      </DialogFooter>
    </form>
  );
}
