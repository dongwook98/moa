"use client";

import { FieldError } from "@/components/form/form-parts";
import { ChoiceChip } from "@/components/ui/choice-chip";
import { Input } from "@/components/ui/input";
import type { ISODate } from "@/lib/dates";

import {
  formatStudyDate,
  REVIEW_PRESETS,
  reviewPresetDate,
  type ReviewPreset,
} from "../journal/format";

/** 프리셋 · 날짜 선택 · 끝(복습 끝내기/안 함) */
export type ReviewChoice = ReviewPreset | "custom" | "end";

export function resolveReviewDate(
  choice: ReviewChoice,
  customDate: ISODate,
  today: ISODate,
): ISODate | null {
  if (choice === "end") return null;
  if (choice === "custom") return customDate;
  return reviewPresetDate(choice, today);
}

/**
 * 다음 복습일 고르기(SCREENS §5·§8). 프리셋 칩 + 날짜 선택 + endLabel(있을 때만).
 * 날짜는 오늘부터 고를 수 있다(D56).
 */
export function ReviewDatePicker({
  legend,
  choice,
  onChoiceChange,
  customDate,
  onCustomDateChange,
  today,
  endLabel,
  endDescription = "더 복습하지 않아요",
  error,
}: {
  legend: string;
  choice: ReviewChoice;
  onChoiceChange: (choice: ReviewChoice) => void;
  customDate: ISODate;
  onCustomDateChange: (date: ISODate) => void;
  today: ISODate;
  endLabel?: string;
  /** endLabel을 골랐을 때의 안내 */
  endDescription?: string;
  error?: string;
}) {
  const date = resolveReviewDate(choice, customDate, today);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-body font-semibold text-text">
        {legend}
      </legend>
      <div className="flex flex-wrap gap-2">
        {REVIEW_PRESETS.map((preset) => (
          <ChoiceChip
            key={preset.key}
            selected={choice === preset.key}
            onClick={() => onChoiceChange(preset.key)}
          >
            {preset.label}
          </ChoiceChip>
        ))}
        <ChoiceChip
          selected={choice === "custom"}
          onClick={() => onChoiceChange("custom")}
        >
          날짜 선택
        </ChoiceChip>
        {endLabel ? (
          <ChoiceChip
            selected={choice === "end"}
            onClick={() => onChoiceChange("end")}
          >
            {endLabel}
          </ChoiceChip>
        ) : null}
      </div>
      {choice === "custom" ? (
        <Input
          type="date"
          aria-label="복습 날짜"
          value={customDate}
          min={today}
          onChange={(event) => onCustomDateChange(event.target.value)}
          aria-invalid={error ? true : undefined}
        />
      ) : null}
      <p className="text-caption text-text-muted">
        {date ? `${formatStudyDate(date)}에 다시 볼게요` : endDescription}
      </p>
      <FieldError message={error} />
    </fieldset>
  );
}
