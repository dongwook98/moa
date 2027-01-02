import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/** DESIGN §4 카드: paper 배경, radius 20, card 그림자, 여백 모바일 20 · 데스크톱 24 */
export const cardStyles = "rounded-xl bg-paper p-5 shadow-card sm:p-6";

type CardProps = ComponentProps<"div"> & {
  as?: "div" | "section" | "article" | "aside";
};

/** 링크 전체가 카드인 곳은 <Link className={cn(cardStyles, …)}>를 쓴다. */
export function Card({ as: Tag = "div", className, ...props }: CardProps) {
  return <Tag className={cn(cardStyles, className)} {...props} />;
}
