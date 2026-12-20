import type { ReactNode } from "react";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** 설정 화면의 섹션 카드 */
export function Section({
  title,
  description,
  tone = "default",
  children,
}: {
  title: string;
  description?: ReactNode;
  tone?: "default" | "danger";
  children: ReactNode;
}) {
  return (
    <Card as="section" aria-label={title} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2
          className={cn(
            "text-card-title font-semibold",
            tone === "danger" ? "text-danger" : "text-text",
          )}
        >
          {title}
        </h2>
        {description ? (
          <p className="text-caption text-text-muted">{description}</p>
        ) : null}
      </div>
      {children}
    </Card>
  );
}
