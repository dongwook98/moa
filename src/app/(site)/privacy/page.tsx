import type { Metadata } from "next";

import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { LegalSection } from "@/features/landing/legal-section";

export const metadata: Metadata = { title: "개인정보처리방침" };

const ISSUES_URL = "https://github.com/dongwook98/moa/issues";

/** 개인정보처리방침 `/privacy` (SSG). 내용은 지금 저장하는 데이터(prisma/schema.prisma)와 맞춘다. */
export default function PrivacyPage() {
  return (
    <PageContainer width="narrow" className="gap-8">
      <div className="flex flex-col gap-2">
        <PageHeader title="개인정보처리방침" />
        <p className="text-caption text-text-muted">시행일 2026년 12월 17일</p>
      </div>
      <p className="text-body text-text-muted">
        moa는 개인 포트폴리오로 운영하는 학습 기록 서비스예요. 서비스에 꼭
        필요한 정보만 모으고, 다른 목적으로 쓰지 않아요.
      </p>
      <LegalSection title="모으는 정보">
        <ul>
          <li>계정: 이메일, 이름, 비밀번호(암호화해 저장)</li>
          <li>
            Google·GitHub로 로그인한 경우: 해당 서비스의 계정 식별자, 프로필
            이미지 주소, 해당 서비스가 발급한 로그인 토큰
          </li>
          <li>
            학습 기록: 직접 입력한 기록 제목과 본문, 분야, 태그, 학습 시간,
            이해도, 복습 일정과 이력, 복습 메모
          </li>
          <li>로그인 세션: 접속 IP 주소, 브라우저 정보(User-Agent)</li>
        </ul>
      </LegalSection>
      <LegalSection title="쓰는 곳">
        <ul>
          <li>로그인과 계정 관리, 비밀번호 재설정 메일 발송</li>
          <li>기록·복습·분석 화면 제공</li>
          <li>무차별 로그인 시도 같은 남용 방지</li>
        </ul>
        <p>학습 기록은 본인만 볼 수 있고, 광고나 외부 분석에 쓰지 않아요.</p>
      </LegalSection>
      <LegalSection title="보관과 삭제">
        <p>
          계정을 삭제하면 계정과 모든 학습 기록, 분야, 태그, 복습 이력, 세션,
          연결된 로그인 정보를 그 자리에서 함께 지워요. 지운 데이터는 되돌릴 수
          없어요. 설정 화면에서 언제든 삭제할 수 있어요.
        </p>
        <p>
          기록 하나를 삭제하면 휴지통에 30일 동안 보관했다가 자동으로 영구
          삭제해요. 그 전에 휴지통에서 복원하거나 바로 영구 삭제할 수 있어요.
        </p>
        <p>
          메일 링크용 일회성 토큰과 로그인 시도 횟수 기록(접속 IP 기준)은 계정과
          따로 저장돼요. 메일 링크는 유효 시간이 지나면 쓸 수 없고, 시도 횟수
          기록은 남용 방지에만 써요.
        </p>
        <p>테스트 계정의 데이터는 누구나 볼 수 있고 매일 초기화돼요.</p>
      </LegalSection>
      <LegalSection title="처리를 맡기는 곳">
        <ul>
          <li>Vercel: 서비스 호스팅</li>
          <li>Neon: 데이터베이스</li>
          <li>Google(Gmail): 비밀번호 재설정·이메일 인증 메일 발송</li>
          <li>Google·GitHub: 소셜 로그인</li>
        </ul>
      </LegalSection>
      <LegalSection title="문의">
        <p>
          개인정보와 관련한 문의나 삭제 요청은{" "}
          <a
            href={ISSUES_URL}
            className="text-link underline underline-offset-4"
            target="_blank"
            rel="noreferrer"
          >
            GitHub 이슈
          </a>
          로 남겨 주세요. 이슈는 공개되니 개인정보는 적지 말아 주세요.
        </p>
      </LegalSection>
    </PageContainer>
  );
}
