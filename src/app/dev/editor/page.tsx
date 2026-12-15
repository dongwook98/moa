import type { Viewport } from "next";
import { notFound } from "next/navigation";

import { EditorPlayground } from "./editor-playground";

// 모바일 키보드가 열리면 화면을 줄여 BlockNote 모바일 서식 도구가 키보드 위에 보이게 한다.
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

/** 개발 전용 에디터 플레이그라운드(TASK-004 스파이크). 프로덕션에서는 404. */
export default function EditorPlaygroundPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <EditorPlayground />;
}
