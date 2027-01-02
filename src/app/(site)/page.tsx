import Image from "next/image";

import { PageContainer } from "@/components/layout/page-container";
import { Mascot } from "@/components/mascot/mascot";
import { Card } from "@/components/ui/card";
import { LandingCta } from "@/features/landing/landing-cta";
import { cn } from "@/lib/utils";

const FEATURES = [
  {
    key: "record",
    eyebrow: "Record",
    title: "배운 것을 바로 기록해요",
    description:
      "블록 에디터로 자유롭게 쓰고, 분야·학습 시간·이해도·태그를 함께 남겨요. 저장하지 않고 나가려 하면 먼저 알려 줘요.",
    alt: "기록 상세 화면. 학습 내용 본문 위에 분야, 학습 시간, 이해도, 태그가 정리되어 있어요.",
  },
  {
    key: "review",
    eyebrow: "Review",
    title: "잊기 전에 다시 꺼내 봐요",
    description:
      "이해도에 맞춰 복습 날짜를 제안하고, 언제든 바꿀 수 있어요. 오늘 할 복습과 밀린 복습을 한곳에서 봐요.",
    alt: "복습 화면. 오늘 예정된 복습과 지연된 복습 목록이 보여요.",
  },
  {
    key: "growth",
    eyebrow: "Growth",
    title: "쌓인 시간을 숫자로 확인해요",
    description:
      "기간별 학습 시간과 학습한 날, 분야별 비중, 지난 기간과의 차이를 입력한 기록 그대로 보여 줘요.",
    alt: "분석 화면. 기간별 학습 시간 합계, 지난 기간 대비 변화, 일별 학습 시간 차트가 보여요.",
  },
] as const;

/** 캡처 원본 크기(데스크톱 1280×800). public/landing/{key}-{light|dark}.webp */
const SHOT = { width: 1280, height: 800 } as const;

/** 소개 `/` (SCREENS.md §1). SSG. 로그인 상태에 따른 버튼만 클라이언트에서 바꾼다. */
export default function Home() {
  return (
    <PageContainer width="wide" className="gap-20 pb-20 sm:gap-24 sm:pb-20">
      <section
        aria-labelledby="hero-title"
        className="flex flex-col items-center gap-8 pt-2 text-center sm:pt-6"
      >
        <Mascot size="lg" preload />
        <div className="flex flex-col gap-3">
          <h1 id="hero-title" className="text-hero font-bold tracking-tight">
            작은 배움이 모여
            <br />
            나만의 성장이 돼요
          </h1>
          <p className="text-body text-text-muted">
            기록하고, 복습하고, 성장을 확인하는 학습 다이어리
          </p>
        </div>
        <LandingCta />
      </section>

      <section aria-labelledby="features-title" className="flex flex-col gap-8">
        <h2 id="features-title" className="sr-only">
          moa로 할 수 있는 것
        </h2>
        {FEATURES.map((feature, index) => (
          <Card
            as="article"
            key={feature.key}
            className="grid items-center gap-6 lg:grid-cols-5 lg:gap-10"
          >
            <div
              className={cn(
                "flex flex-col gap-2 lg:col-span-2",
                index % 2 === 1 && "lg:order-last",
              )}
            >
              <p
                lang="en"
                className="text-caption font-semibold text-text-muted"
              >
                {feature.eyebrow}
              </p>
              <h3 className="text-section font-semibold">{feature.title}</h3>
              <p className="text-body text-text-muted">{feature.description}</p>
            </div>
            <div className="overflow-hidden rounded-lg border border-border lg:col-span-3">
              {/*
                테마에 맞는 캡처 1장만 보인다. lazy라 숨긴 쪽은 받지 않는다.
                첫 블록은 데스크톱 첫 화면에 걸려 LCP가 될 수 있어 eager로 받는다.
              */}
              <Image
                src={`/landing/${feature.key}-light.webp`}
                {...SHOT}
                alt={feature.alt}
                sizes="(min-width: 1024px) 560px, 100vw"
                loading={index === 0 ? "eager" : "lazy"}
                className="h-auto w-full dark:hidden"
              />
              <Image
                src={`/landing/${feature.key}-dark.webp`}
                {...SHOT}
                alt={feature.alt}
                sizes="(min-width: 1024px) 560px, 100vw"
                loading={index === 0 ? "eager" : "lazy"}
                className="hidden h-auto w-full dark:block"
              />
            </div>
          </Card>
        ))}
      </section>

      {/* surface-soft 배경이면 secondary 버튼이 묻혀서 paper 카드로 둔다. */}
      <Card
        as="section"
        aria-labelledby="cta-title"
        className="flex flex-col items-center gap-6 py-12 text-center sm:py-12"
      >
        <div className="flex flex-col gap-2">
          <h2 id="cta-title" className="text-section font-semibold">
            오늘 배운 것 하나부터 모아 볼까요?
          </h2>
          <p lang="en" className="text-body text-text-muted">
            Small steps, meaningful growth.
          </p>
        </div>
        <LandingCta />
      </Card>
    </PageContainer>
  );
}
