"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { cardStyles } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { daysBetween, isISODate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import {
  MAX_CUSTOM_DAYS,
  type AnalyticsQuery,
} from "@/lib/validations/analytics";
import type { DateRange } from "@/server/services/analytics-aggregate";

import { PRESET_OPTIONS } from "./format";

export const PERIOD_GROUP_ID = "analytics-period";

type PeriodPickerProps = {
  params: AnalyticsQuery;
  /** 직접 선택 입력의 초깃값. 지금 보고 있는 기간 */
  range: DateRange | undefined;
  onChange: (params: AnalyticsQuery) => void;
};

/** 기간 세그먼트 [이번 주 | 이번 달 | 최근 30일 | 직접 선택] (SCREENS §9) */
export function PeriodPicker({ params, range, onChange }: PeriodPickerProps) {
  const [customOpen, setCustomOpen] = useState(params.preset === "custom");
  const active = customOpen ? "custom" : params.preset;

  return (
    <div className="flex flex-col gap-3">
      <div
        id={PERIOD_GROUP_ID}
        role="group"
        aria-label="기간"
        className="grid grid-cols-4 gap-1 rounded-lg bg-surface-soft p-1"
      >
        {PRESET_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={active === option.value}
            onClick={() => {
              if (option.value === "custom") {
                setCustomOpen(true);
                return;
              }
              setCustomOpen(false);
              onChange({ preset: option.value });
            }}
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
      {customOpen && (
        <CustomRangeForm
          key={range ? `${range.from}~${range.to}` : "empty"}
          initial={range}
          onSubmit={(from, to) => onChange({ preset: "custom", from, to })}
        />
      )}
    </div>
  );
}

function rangeError(from: string, to: string): string | null {
  if (!isISODate(from) || !isISODate(to))
    return "시작일과 종료일을 골라 주세요.";
  if (daysBetween(from, to) < 0) return "종료일을 시작일 이후로 골라 주세요.";
  if (daysBetween(from, to) + 1 > MAX_CUSTOM_DAYS) {
    return `기간은 ${MAX_CUSTOM_DAYS}일까지 고를 수 있어요.`;
  }
  return null;
}

function CustomRangeForm({
  initial,
  onSubmit,
}: {
  initial: DateRange | undefined;
  onSubmit: (from: string, to: string) => void;
}) {
  const [from, setFrom] = useState(initial?.from ?? "");
  const [to, setTo] = useState(initial?.to ?? "");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const message = rangeError(from, to);
    setError(message);
    if (!message) onSubmit(from, to);
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={cn(cardStyles, "flex flex-col gap-2 p-4 sm:p-4")}
    >
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-36 flex-1 flex-col gap-2">
          <Label htmlFor="analytics-from">시작일</Label>
          <Input
            id="analytics-from"
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            aria-invalid={error !== null}
            aria-describedby={error ? "analytics-range-error" : undefined}
          />
        </div>
        <div className="flex min-w-36 flex-1 flex-col gap-2">
          <Label htmlFor="analytics-to">종료일</Label>
          <Input
            id="analytics-to"
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
            aria-invalid={error !== null}
            aria-describedby={error ? "analytics-range-error" : undefined}
          />
        </div>
        <Button type="submit" className="h-12 px-5">
          보기
        </Button>
      </div>
      {error && (
        <p
          id="analytics-range-error"
          role="alert"
          className="text-caption text-danger"
        >
          {error}
        </p>
      )}
    </form>
  );
}
