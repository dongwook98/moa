"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { ApiClientError } from "@/lib/api/client";
import { isSessionExpired } from "@/lib/api/session-expired";
import type { ISODate } from "@/lib/dates";
import {
  journalInputSchema,
  journalPatchSchema,
  type EditorDocument,
  type JournalInput,
  type JournalPatch,
} from "@/lib/validations/journal";
import type { JournalDetail } from "@/server/services/journal-view";

import { fromEditorBlocks } from "./editor-document/adapter";
import { hasUnsavedChanges, type FormSnapshot } from "./form-snapshot";
import {
  createJournal,
  invalidateAfterJournalChange,
  journalKeys,
  updateJournal,
} from "./queries";
import { deriveSaveStatus, type SaveError } from "./save-status";
import { useUnsavedChangesGuard } from "./use-unsaved-changes-guard";

export type JournalFieldErrors = Record<string, string>;

/** Zod·API 오류를 최상위 필드 이름별 첫 메시지로 모은다(tagNames.0 → tagNames). */
function toFieldErrors(
  issues: { path: PropertyKey[]; message: string }[],
): JournalFieldErrors {
  const errors: JournalFieldErrors = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "_");
    errors[key] ??= issue.message;
  }
  return errors;
}

/**
 * 기록 폼의 저장 보호(TECH_SPEC §6.2): 생성·수정 요청, 필드 오류, 저장 상태,
 * 미저장 변경 이탈 경고, 409 충돌. 입력값은 폼이 갖고 여기에는 지금 값을 넘긴다.
 */
export function useJournalForm({
  journal,
  snapshot,
  doc,
  reviewDate,
  onInvalid,
}: {
  /** 있으면 수정, 없으면 새 기록 */
  journal?: JournalDetail;
  snapshot: FormSnapshot;
  /** 형식이 틀린 본문이면 null */
  doc: EditorDocument | null;
  /** 새 기록의 다음 복습일. 일정을 만들지 않으면 null */
  reviewDate: ISODate | null;
  /** 저장이 필드 오류로 막혔을 때(클라이언트·서버 검증) */
  onInvalid?: (errors: JournalFieldErrors) => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [expectedUpdatedAt, setExpectedUpdatedAt] = useState(
    journal?.updatedAt,
  );
  const [errors, setErrors] = useState<JournalFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<SaveError | null>(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [reloading, startReload] = useTransition();
  // 처음 그릴 때의 값이 기준이고, 수정 저장에 성공하면 그때 보낸 값으로 바꾼다.
  const [savedSnapshot, setSavedSnapshot] = useState(snapshot);
  const dirty = hasUnsavedChanges(savedSnapshot, snapshot);
  const guard = useUnsavedChangesGuard(dirty);

  function showErrors(next: JournalFieldErrors) {
    setErrors(next);
    onInvalid?.(next);
  }

  function handleError(error: unknown) {
    setSaved(false);
    if (error instanceof ApiClientError) {
      if (error.code === "VALIDATION_FAILED") {
        showErrors(
          toFieldErrors(
            Object.entries(error.fields).map(([path, message]) => ({
              path: path.split("."),
              message,
            })),
          ),
        );
        setFormError("입력값을 확인해 주세요.");
        return;
      }
      if (error.code === "STALE_WRITE") {
        setSaveError("conflict");
        setConflictOpen(true);
        return;
      }
    }
    setSaveError(isSessionExpired(error) ? "expired" : "failed");
  }

  const createMutation = useMutation({
    mutationFn: createJournal,
    onSuccess: ({ journal: created, isFirstJournal }) => {
      queryClient.setQueryData(journalKeys.detail(created.id), created);
      void invalidateAfterJournalChange(queryClient);
      router.push(`/journal/${created.id}${isFirstJournal ? "?first=1" : ""}`);
    },
    onError: handleError,
  });

  const updateMutation = useMutation({
    mutationFn: (patch: JournalPatch) => updateJournal(journal!.id, patch),
    onSuccess: (updated) => {
      queryClient.setQueryData(journalKeys.detail(updated.id), updated);
      void invalidateAfterJournalChange(queryClient);
      setExpectedUpdatedAt(updated.updatedAt);
      setSaved(true);
    },
    onError: handleError,
  });

  // 새 기록은 상세로 이동할 때까지 버튼을 막아 중복 생성을 막는다.
  const pending =
    createMutation.isPending ||
    createMutation.isSuccess ||
    updateMutation.isPending;

  function save() {
    if (pending) return;
    setFormError(null);
    setSaveError(null);
    setSaved(false);
    const { body, ...fields } = snapshot;

    if (journal) {
      const result = journalPatchSchema.safeParse({
        ...fields,
        // 본문을 고치지 않았으면 보내지 않아 저장된 문서를 그대로 둔다.
        ...(doc && body !== savedSnapshot.body ? { content: doc } : {}),
        expectedUpdatedAt,
      });
      if (!result.success) {
        showErrors(toFieldErrors(result.error.issues));
        return;
      }
      setErrors({});
      updateMutation.mutate(result.data, {
        onSuccess: () => setSavedSnapshot(snapshot),
      });
      return;
    }

    const input: JournalInput = {
      ...fields,
      content: doc ?? fromEditorBlocks([]),
      review: reviewDate ? { nextReviewDate: reviewDate } : null,
    };
    const result = journalInputSchema.safeParse(input);
    if (!result.success) {
      showErrors(toFieldErrors(result.error.issues));
      return;
    }
    setErrors({});
    createMutation.mutate(result.data);
  }

  /** 서버 컴포넌트가 최신 기록을 다시 읽으면 updatedAt key가 바뀌어 폼을 새로 그린다. */
  function loadLatest() {
    if (!journal) return;
    void queryClient.invalidateQueries({
      queryKey: journalKeys.detail(journal.id),
    });
    startReload(() => router.refresh());
  }

  return {
    save,
    pending,
    status: deriveSaveStatus({
      pending,
      error: saveError,
      dirty,
      savedOnce: saved,
    }),
    errors,
    /** 저장 전에 폼이 알아낸 필드 오류를 더한다. 다음 저장 때 지워진다. */
    addFieldError: (field: string, message: string) =>
      setErrors((prev) => ({ ...prev, [field]: message })),
    formError,
    saveError,
    guard,
    conflict: {
      open: conflictOpen,
      setOpen: setConflictOpen,
      loadLatest,
      reloading,
    },
  };
}
