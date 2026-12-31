"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import { CategoryDialog } from "@/features/category/category-dialog";
import {
  categoryQueries,
  deleteCategory,
  invalidateAfterCategoryChange,
} from "@/features/category/queries";
import { CATEGORY_DOT } from "@/features/journal/journal-parts";
import { mutationErrorMessage } from "@/lib/api/session-expired";
import type { CategoryListItem } from "@/server/services/category-view";

import { Section } from "./section";

const DELETE_FAILED_MESSAGE = "삭제하지 못했어요. 잠시 후 다시 시도해 주세요.";

/** 분야 관리(SCREENS §10-3). 목록 + [분야 추가], 항목마다 [수정] [삭제]. */
export function CategorySection() {
  const { data, isPending, isError, refetch } = useQuery(
    categoryQueries.list(),
  );
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<CategoryListItem | null>(null);
  const [deleting, setDeleting] = useState<CategoryListItem | null>(null);

  return (
    <Section
      title="분야 관리"
      description="기록을 묶어 볼 분야를 만들고 고쳐요"
    >
      {isPending ? (
        <Skeleton aria-hidden className="h-24 rounded-lg" />
      ) : isError ? (
        <Notice className="flex flex-col items-start gap-3">
          <p className="text-text">분야를 불러오지 못했어요.</p>
          <Button variant="secondary" onClick={() => refetch()}>
            다시 시도
          </Button>
        </Notice>
      ) : data.length === 0 ? (
        <p className="text-body text-text-muted">아직 만든 분야가 없어요.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {data.map((category) => (
            <li
              key={category.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2"
            >
              <span
                aria-hidden
                className={`size-2 shrink-0 rounded-full ${CATEGORY_DOT[category.color]}`}
              />
              <span className="min-w-0 flex-1 truncate text-body text-text">
                {category.name}
              </span>
              <span className="text-caption text-text-muted tabular-nums">
                기록 {category.journalCount}개
              </span>
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  aria-label={`${category.name} 수정`}
                  onClick={() => setEditing(category)}
                >
                  수정
                </Button>
                <Button
                  variant="ghost"
                  aria-label={`${category.name} 삭제`}
                  onClick={() => setDeleting(category)}
                >
                  삭제
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div>
        <Button variant="secondary" onClick={() => setAdding(true)}>
          분야 추가
        </Button>
      </div>
      <CategoryDialog open={adding} onOpenChange={setAdding} />
      <CategoryDialog
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
        category={editing ?? undefined}
      />
      <DeleteCategoryDialog
        category={deleting}
        onClose={() => setDeleting(null)}
      />
    </Section>
  );
}

function DeleteCategoryDialog({
  category,
  onClose,
}: {
  category: CategoryListItem | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (id: string) => deleteCategory(id),
    onMutate: () => setError(null),
    onSuccess: () => {
      void invalidateAfterCategoryChange(queryClient, { deleted: true });
      toast("분야를 삭제했어요.");
      onClose();
    },
    onError: (cause) =>
      setError(mutationErrorMessage(cause, DELETE_FAILED_MESSAGE)),
  });

  return (
    <AlertDialog
      open={category !== null}
      onOpenChange={(open) => {
        if (mutation.isPending) return;
        if (!open) {
          setError(null);
          onClose();
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>분야를 삭제할까요?</AlertDialogTitle>
          <AlertDialogDescription>
            {category
              ? `이 분야의 기록 ${category.journalCount}개는 미분류가 돼요.`
              : null}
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
            onClick={() => category && mutation.mutate(category.id)}
          >
            삭제
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
