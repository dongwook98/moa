"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Field, FormAlert, SubmitButton } from "@/components/form/form-parts";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CATEGORY_DOT } from "@/features/journal/journal-parts";
import { ApiClientError } from "@/lib/api/client";
import { mutationErrorMessage } from "@/lib/api/session-expired";
import { CATEGORY_COLORS, type CategoryColor } from "@/lib/categories";
import { cn } from "@/lib/utils";
import {
  CATEGORY_NAME_MAX_LENGTH,
  categoryInputSchema,
} from "@/lib/validations/category";
import type { CategoryListItem } from "@/server/services/category-view";
import type { CategoryRef } from "@/server/services/journal-view";

import { CATEGORY_COLOR_LABELS, suggestUnusedColor } from "./color";
import {
  categoryKeys,
  categoryQueries,
  createCategory,
  invalidateAfterCategoryChange,
  updateCategory,
} from "./queries";

const DUPLICATE_MESSAGE = "이미 있는 분야 이름이에요.";
const FAILED_MESSAGE = "저장하지 못했어요. 잠시 후 다시 시도해 주세요.";

type Errors = Partial<Record<"name" | "color" | "form", string>>;

/**
 * 분야 추가·수정 다이얼로그. category가 있으면 수정, 없으면 추가.
 * 설정 화면과 기록 폼의 [새 분야 만들기]가 함께 쓴다.
 */
export function CategoryDialog({
  open,
  onOpenChange,
  category,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category?: CategoryRef;
  onSaved?: (category: CategoryRef) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open ? (
          <CategoryForm
            category={category}
            onSaved={onSaved}
            onDone={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function CategoryForm({
  category,
  onSaved,
  onDone,
}: {
  category?: CategoryRef;
  onSaved?: (category: CategoryRef) => void;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const colorGroupId = useId();
  const { data: categories } = useQuery(categoryQueries.list());
  const [name, setName] = useState(category?.name ?? "");
  const [pickedColor, setPickedColor] = useState<CategoryColor | null>(null);
  const [errors, setErrors] = useState<Errors>({});

  // 고르기 전까지는 아직 쓰지 않은 색을 기본으로 제안한다(DESIGN §2.5).
  const color =
    pickedColor ??
    category?.color ??
    suggestUnusedColor(categories?.map((item) => item.color) ?? []);

  const mutation = useMutation({
    mutationFn: (input: { name: string; color: CategoryColor }) =>
      category ? updateCategory(category.id, input) : createCategory(input),
    onSuccess: async (saved) => {
      if (!category) {
        // 첫 목록을 불러오는 중이면 무효화해도 그 조회를 그대로 써서 새 분야가 빠진다. 먼저 취소한다.
        await queryClient.cancelQueries({ queryKey: categoryKeys.all });
        // 새 분야를 바로 고를 수 있도록 목록 캐시에 먼저 넣고, 이어서 서버 값으로 맞춘다.
        queryClient.setQueryData<CategoryListItem[]>(categoryKeys.all, (old) =>
          old ? [...old, { ...saved, journalCount: 0 }] : old,
        );
      }
      void invalidateAfterCategoryChange(queryClient);
      toast(category ? "분야를 수정했어요." : "분야를 추가했어요.");
      onSaved?.(saved);
      onDone();
    },
    onError: (cause) => {
      if (cause instanceof ApiClientError) {
        if (cause.code === "DUPLICATE_NAME") {
          setErrors({ name: DUPLICATE_MESSAGE });
          return;
        }
        if (cause.code === "VALIDATION_FAILED") {
          setErrors({ name: cause.fields.name, color: cause.fields.color });
          return;
        }
      }
      setErrors({ form: mutationErrorMessage(cause, FAILED_MESSAGE) });
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // 기록 폼 안에서 열면 React 이벤트가 바깥 <form>까지 올라가 기록이 저장된다. 여기서 끊는다.
    event.stopPropagation();
    if (mutation.isPending) return;
    const parsed = categoryInputSchema.safeParse({ name, color });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] === "color" ? "color" : "name";
        next[key] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    mutation.mutate(parsed.data);
  }

  return (
    <form noValidate className="flex flex-col gap-5" onSubmit={onSubmit}>
      <DialogHeader>
        <DialogTitle className="text-card-title font-semibold text-text">
          {category ? "분야 수정" : "분야 추가"}
        </DialogTitle>
        <DialogDescription>
          기록을 묶어 볼 분야의 이름과 색을 정해요.
        </DialogDescription>
      </DialogHeader>
      {errors.form ? <FormAlert>{errors.form}</FormAlert> : null}
      <Field
        label="이름"
        name="name"
        autoComplete="off"
        maxLength={CATEGORY_NAME_MAX_LENGTH}
        value={name}
        onChange={(event) => setName(event.target.value)}
        error={errors.name}
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-body font-semibold text-text">색</legend>
        <div className="flex flex-wrap gap-1">
          {CATEGORY_COLORS.map((value) => (
            <label
              key={value}
              className="relative flex size-11 cursor-pointer items-center justify-center rounded-full has-focus-visible:ring-2 has-focus-visible:ring-ring"
            >
              <input
                type="radio"
                name={colorGroupId}
                value={value}
                checked={color === value}
                onChange={() => setPickedColor(value)}
                aria-label={CATEGORY_COLOR_LABELS[value]}
                className="peer sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  "flex size-8 items-center justify-center rounded-full text-paper ring-offset-2 ring-offset-popover peer-checked:ring-2 peer-checked:ring-text",
                  CATEGORY_DOT[value],
                )}
              >
                {color === value ? <Check className="size-4" /> : null}
              </span>
            </label>
          ))}
        </div>
        {errors.color ? (
          <p className="text-caption text-danger">{errors.color}</p>
        ) : null}
      </fieldset>
      <DialogFooter>
        <Button
          type="button"
          variant="secondary"
          onClick={onDone}
          disabled={mutation.isPending}
        >
          취소
        </Button>
        <SubmitButton pending={mutation.isPending} className="w-auto">
          {category ? "저장" : "추가"}
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}
