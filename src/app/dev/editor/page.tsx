import { notFound } from "next/navigation";

import { EditorPlayground } from "./editor-playground";

/** 개발 전용 에디터 플레이그라운드(TASK-004 스파이크). 프로덕션에서는 404. */
export default function EditorPlaygroundPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <EditorPlayground />;
}
