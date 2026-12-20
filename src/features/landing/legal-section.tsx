import type { ReactNode } from "react";

/** 개인정보처리방침·이용약관의 한 조항 */
export function LegalSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-card-title font-semibold">{title}</h2>
      <div className="flex flex-col gap-2 text-body text-text-muted [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}
