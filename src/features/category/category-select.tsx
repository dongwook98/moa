"use client";

import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";

import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { CategoryRef } from "@/server/services/journal-view";

import { CategoryDialog } from "./category-dialog";
import { categoryQueries } from "./queries";

const NEW_CATEGORY = "__new__";
const SELECT_CLASS =
  "h-12 w-full rounded-lg border border-input bg-paper px-3 text-body text-text outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-danger disabled:opacity-50";

/**
 * 기록 폼의 분야 선택. 없음 + 내 분야 + [새 분야 만들기](만들면 바로 선택한다).
 * current는 수정 중인 기록의 분야로, 목록을 불러오기 전에도 선택 값을 보여 주는 데 쓴다.
 */
export function CategorySelect({
  value,
  onChange,
  current,
  error,
}: {
  value: string | null;
  onChange: (categoryId: string | null) => void;
  current?: CategoryRef | null;
  error?: string;
}) {
  const id = useId();
  const { data } = useQuery(categoryQueries.list());
  const [creating, setCreating] = useState(false);

  const options: CategoryRef[] = data ?? [];
  const hasValue = value === null || options.some((item) => item.id === value);
  // 목록에 아직 없는 현재 분야(불러오는 중)도 선택 값으로 보여 준다.
  const extra = !hasValue && current?.id === value ? current : null;

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>분야</Label>
      <select
        id={id}
        value={value ?? ""}
        aria-invalid={error ? true : undefined}
        onChange={(event) => {
          const next = event.target.value;
          if (next === NEW_CATEGORY) {
            setCreating(true);
            return;
          }
          onChange(next === "" ? null : next);
        }}
        className={cn(SELECT_CLASS)}
      >
        <option value="">없음</option>
        {extra ? <option value={extra.id}>{extra.name}</option> : null}
        {options.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
        <option value={NEW_CATEGORY}>+ 새 분야 만들기</option>
      </select>
      {error ? <p className="text-caption text-danger">{error}</p> : null}
      <CategoryDialog
        open={creating}
        onOpenChange={setCreating}
        onSaved={(saved) => onChange(saved.id)}
      />
    </div>
  );
}
