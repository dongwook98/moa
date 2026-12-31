"use client";

import { useState } from "react";

import { FieldError } from "@/components/form/form-parts";
import { ChoiceChip } from "@/components/ui/choice-chip";
import { Input } from "@/components/ui/input";

import { formatDuration, parseDuration, splitDuration } from "./format";

const QUICK_DURATIONS = [30, 60, 90, 120];

/**
 * 학습 시간(분) 입력. 시간·분 칸에 쓴 글자는 여기서만 갖고, 부모에는 합친 분만 알린다.
 * 숫자가 아니면 NaN을 알려 저장할 때 검증에서 걸리게 한다.
 */
export function DurationField({
  value,
  onChange,
  error,
}: {
  value: number | null;
  onChange: (minutes: number | null) => void;
  error?: string;
}) {
  const [text, setText] = useState(() => splitDuration(value));

  function change(next: { hours: string; minutes: string }) {
    setText(next);
    onChange(parseDuration(next.hours, next.minutes));
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-body font-semibold text-text">
        학습 시간
      </legend>
      <div className="flex flex-wrap gap-2">
        {QUICK_DURATIONS.map((quick) => (
          <ChoiceChip
            key={quick}
            selected={value === quick}
            onClick={() => change(splitDuration(quick))}
          >
            {formatDuration(quick)}
          </ChoiceChip>
        ))}
      </div>
      <div className="flex items-center gap-2 text-body text-text">
        <Input
          aria-label="시간"
          inputMode="numeric"
          value={text.hours}
          onChange={(event) => change({ ...text, hours: event.target.value })}
          aria-invalid={error ? true : undefined}
          className="w-16 text-right tabular-nums"
        />
        시간
        <Input
          aria-label="분"
          inputMode="numeric"
          value={text.minutes}
          onChange={(event) => change({ ...text, minutes: event.target.value })}
          aria-invalid={error ? true : undefined}
          className="w-16 text-right tabular-nums"
        />
        분
      </div>
      <FieldError message={error} />
    </fieldset>
  );
}
