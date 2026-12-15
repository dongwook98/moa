import { notFound } from "next/navigation";

import { ApiError } from "@/server/http/errors";
import { getJournal } from "@/server/services/journal-service";

/** 서버 컴포넌트용. 내 기록이 아니거나 없으면 404 화면(소유권은 service가 확인한다). */
export async function loadJournalOr404(userId: string, id: string) {
  try {
    return await getJournal(userId, id);
  } catch (error) {
    if (error instanceof ApiError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
}
