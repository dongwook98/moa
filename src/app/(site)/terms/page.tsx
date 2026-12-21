import type { Metadata } from "next";
import Link from "next/link";

import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { LegalSection } from "@/features/landing/legal-section";

export const metadata: Metadata = { title: "이용약관" };

/** 이용약관 `/terms` (SSG) */
export default function TermsPage() {
  return (
    <PageContainer width="narrow" className="gap-8">
      <div className="flex flex-col gap-2">
        <PageHeader title="이용약관" />
        <p className="text-caption text-text-muted">시행일 2026년 12월 17일</p>
      </div>
      <LegalSection title="서비스">
        <p>
          moa는 학습 기록, 복습, 분석을 돕는 개인 학습 다이어리예요. 개인
          포트폴리오로 무료 운영하며, 기능과 운영 방식은 예고 없이 바뀌거나
          중단될 수 있어요.
        </p>
      </LegalSection>
      <LegalSection title="계정">
        <ul>
          <li>
            계정 정보는 본인이 관리해요. 다른 사람의 이메일로 가입하지 말아
            주세요.
          </li>
          <li>설정 화면에서 언제든 계정을 삭제할 수 있어요.</li>
        </ul>
      </LegalSection>
      <LegalSection title="테스트 계정">
        <ul>
          <li>
            여러 사람이 함께 쓰는 공용 계정이에요. 개인정보나 민감한 내용을 적지
            말아 주세요.
          </li>
          <li>
            데이터는 매일 초기화되고, 비밀번호 변경·계정 삭제 같은 기능은 막혀
            있어요.
          </li>
        </ul>
      </LegalSection>
      <LegalSection title="기록과 책임">
        <ul>
          <li>작성한 학습 기록의 권리와 책임은 작성한 사람에게 있어요.</li>
          <li>
            중요한 기록은 따로 보관해 주세요. 무료 개인 프로젝트라 데이터
            손실이나 서비스 중단에 대한 책임을 지기 어려워요.
          </li>
          <li>
            서비스를 방해하거나 다른 사람의 데이터에 접근하려는 이용은 막을 수
            있어요.
          </li>
        </ul>
        <p>
          개인정보 처리는{" "}
          <Link
            href="/privacy"
            className="text-link underline underline-offset-4"
          >
            개인정보처리방침
          </Link>
          을 따라요.
        </p>
      </LegalSection>
    </PageContainer>
  );
}
