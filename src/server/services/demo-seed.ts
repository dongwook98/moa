import type { CategoryColor } from "@/lib/categories";
import { addDays, type ISODate } from "@/lib/dates";
import {
  EDITOR_DOCUMENT_VERSION,
  type EditorBlock,
  type EditorDocument,
} from "@/features/journal/editor-document/schema";

/**
 * 테스트 계정 시드(TECH_SPEC §9.1). 오늘을 기준으로 한 상대 날짜라 매일 리셋하면 늘 "최근 5주"가 된다.
 * 무작위 값 없이 같은 날짜면 같은 데이터를 만든다.
 */
export type DemoSeed = {
  /** 가입일. 분석의 "가입 전 기간" 처리가 시드 기간을 자르지 않도록 가장 오래된 기록보다 앞선다. */
  userCreatedOn: ISODate;
  categories: { key: string; name: string; color: CategoryColor }[];
  journals: DemoJournal[];
};

export type DemoJournal = {
  title: string;
  studyDate: ISODate;
  durationMinutes: number | null;
  understandingLevel: number | null;
  categoryKey: string | null;
  tagNames: string[];
  content: EditorDocument;
  /** 현재 복습 일정. null이면 복습 안 함(또는 종료) */
  nextReviewDate: ISODate | null;
  /** 오래된 순 */
  sessions: {
    reviewedOn: ISODate;
    understandingLevel: number | null;
    memo: string | null;
    nextReviewDate: ISODate | null;
  }[];
};

export const DEMO_USER_NAME = "테스트 계정";

const CATEGORIES = [
  { key: "frontend", name: "프론트엔드", color: "sky" },
  { key: "algorithm", name: "알고리즘", color: "honey" },
  { key: "cs", name: "CS 기초", color: "lavender" },
  { key: "english", name: "영어", color: "peach" },
] as const satisfies DemoSeed["categories"];

type CategoryKey = (typeof CATEGORIES)[number]["key"];

/** 날짜는 모두 오늘 기준 일수. ago는 과거(양수), next는 오늘 기준 상대값(음수면 지난 날). */
type Template = {
  ago: number;
  title: string;
  category: CategoryKey | null;
  tags: string[];
  minutes: number | null;
  level: number | null;
  summary: string;
  points?: string[];
  checklist?: [string, boolean][];
  next?: number;
  sessions?: {
    ago: number;
    level: number | null;
    memo?: string;
    next: number | null;
  }[];
};

const RETRO_CHECKLIST: [string, boolean][] = [
  ["이번 주 목표 학습 시간 채우기", true],
  ["지연된 복습 먼저 처리하기", false],
  ["다음 주 학습 계획 세우기", true],
];

const TEMPLATES: Template[] = [
  {
    ago: 37,
    title: "React 렌더링 과정 정리",
    category: "frontend",
    tags: ["React"],
    minutes: 90,
    level: 3,
    summary: "상태가 바뀌었을 때 화면이 다시 그려지기까지의 흐름을 정리했다.",
    points: [
      "트리거 → 렌더 → 커밋 세 단계로 나뉜다.",
      "렌더 단계는 순수해야 하고 여러 번 실행될 수 있다.",
      "DOM 변경은 커밋 단계에서만 일어난다.",
    ],
    sessions: [
      { ago: 34, level: 3, memo: "커밋 단계 설명이 헷갈렸다.", next: -27 },
      { ago: 27, level: 4, next: null },
    ],
  },
  {
    ago: 36,
    title: "이분 탐색 경계 조건",
    category: "algorithm",
    tags: ["이분 탐색"],
    minutes: 60,
    level: 2,
    summary: "lower bound와 upper bound를 직접 구현하며 경계를 맞춰 봤다.",
    points: [
      "구간을 [lo, hi)로 고정하면 종료 조건이 단순해진다.",
      "mid는 lo + (hi - lo) / 2로 계산한다.",
    ],
    sessions: [
      { ago: 33, level: 3, next: -26 },
      {
        ago: 26,
        level: 4,
        memo: "반열린 구간으로 통일하니 실수가 줄었다.",
        next: 4,
      },
    ],
    next: 4,
  },
  {
    ago: 35,
    title: "Reading: 기술 블로그 한 편",
    category: "english",
    tags: ["리딩"],
    minutes: 30,
    level: null,
    summary: "영어 기술 블로그 글을 한 편 읽고 모르는 표현을 정리했다.",
    points: ["trade-off, caveat, idempotent 같은 표현을 다시 봤다."],
  },
  {
    ago: 33,
    title: "TCP 3-way handshake",
    category: "cs",
    tags: ["네트워크"],
    minutes: 45,
    level: 2,
    summary: "연결을 맺을 때 SYN, SYN-ACK, ACK가 오가는 이유를 정리했다.",
    points: [
      "양쪽의 초기 시퀀스 번호를 서로 확인하기 위해 세 번 주고받는다.",
      "연결 종료는 4-way handshake로 진행된다.",
    ],
    sessions: [{ ago: 30, level: 3, next: -3 }],
    next: -3,
  },
  {
    ago: 32,
    title: "useEffect 의존성 배열",
    category: "frontend",
    tags: ["React"],
    minutes: 70,
    level: 3,
    summary: "의존성 배열을 빠뜨렸을 때 생기는 문제와 해결 방법을 정리했다.",
    points: [
      "effect 안에서 쓰는 반응형 값은 모두 의존성에 넣는다.",
      "외부 시스템과 동기화할 때만 effect를 쓴다.",
    ],
    sessions: [{ ago: 29, level: 4, next: -1 }],
    next: -1,
  },
  {
    ago: 30,
    title: "DP 기초: 계단 오르기",
    category: "algorithm",
    tags: ["동적 계획법"],
    minutes: 80,
    level: 2,
    summary: "점화식을 세우고 메모이제이션과 반복문 두 방식으로 풀었다.",
    points: ["dp[i] = dp[i-1] + dp[i-2]", "공간은 변수 두 개로 줄일 수 있다."],
    sessions: [
      { ago: 27, level: 2, memo: "점화식을 바로 떠올리지 못했다.", next: -20 },
      { ago: 20, level: 3, next: 0 },
    ],
    next: 0,
  },
  {
    ago: 29,
    title: "영어 단어 30개",
    category: "english",
    tags: ["단어"],
    minutes: 20,
    level: null,
    summary: "개발 문서에 자주 나오는 단어 30개를 외웠다.",
  },
  {
    ago: 28,
    title: "프로세스와 스레드",
    category: "cs",
    tags: ["운영체제"],
    minutes: 50,
    level: 3,
    summary: "프로세스와 스레드가 자원을 나누는 방식을 비교했다.",
    points: [
      "스레드는 같은 프로세스의 힙과 코드 영역을 공유한다.",
      "컨텍스트 스위칭 비용은 스레드가 더 작다.",
    ],
    next: -2,
  },
  {
    ago: 26,
    title: "TypeScript 제네릭 기초",
    category: "frontend",
    tags: ["TypeScript"],
    minutes: 60,
    level: 3,
    summary: "제네릭 함수와 제약 조건(extends)을 연습했다.",
    points: [
      "타입 매개변수는 호출할 때 추론된다.",
      "extends로 쓸 수 있는 타입의 범위를 좁힌다.",
    ],
    sessions: [{ ago: 23, level: 4, next: 6 }],
    next: 6,
  },
  {
    ago: 25,
    title: "그래프 탐색 BFS·DFS",
    category: "algorithm",
    tags: ["그래프"],
    minutes: 90,
    level: 3,
    summary: "같은 문제를 BFS와 DFS로 각각 풀어 보고 차이를 비교했다.",
    points: [
      "최단 거리(가중치 없음)는 BFS로 구한다.",
      "방문 처리는 큐에 넣을 때 해야 중복을 막는다.",
    ],
    sessions: [
      { ago: 22, level: 4, next: -15 },
      { ago: 15, level: 5, memo: "이제 바로 구현할 수 있다.", next: null },
    ],
  },
  {
    ago: 23,
    title: "주간 회고",
    category: null,
    tags: ["회고"],
    minutes: null,
    level: null,
    summary: "이번 주 학습을 돌아봤다.",
    checklist: RETRO_CHECKLIST,
  },
  {
    ago: 22,
    title: "Next.js App Router 라우팅",
    category: "frontend",
    tags: ["Next.js"],
    minutes: 75,
    level: 4,
    summary: "폴더 구조로 라우트를 만들고 레이아웃을 중첩하는 방법을 익혔다.",
    points: [
      "page.tsx가 있어야 라우트로 공개된다.",
      "(group) 폴더는 URL에 영향을 주지 않는다.",
    ],
    sessions: [{ ago: 19, level: 4, next: 9 }],
    next: 9,
  },
  {
    ago: 21,
    title: "HTTP 캐시 헤더",
    category: "cs",
    tags: ["네트워크"],
    minutes: 40,
    level: 3,
    summary: "Cache-Control과 ETag로 캐시를 제어하는 방법을 정리했다.",
    points: [
      "no-cache는 저장하되 쓰기 전에 검증한다.",
      "no-store는 저장하지 않는다.",
    ],
  },
  {
    ago: 19,
    title: "Reading: 오픈소스 README 읽기",
    category: "english",
    tags: ["리딩"],
    minutes: 25,
    level: 4,
    summary: "자주 쓰는 라이브러리의 README를 원문으로 읽었다.",
  },
  {
    ago: 18,
    title: "최단 경로 다익스트라",
    category: "algorithm",
    tags: ["그래프"],
    minutes: 100,
    level: 2,
    summary: "우선순위 큐로 다익스트라를 구현했다.",
    points: [
      "음수 간선이 있으면 쓸 수 없다.",
      "꺼낸 거리가 기록된 거리보다 크면 건너뛴다.",
    ],
    sessions: [{ ago: 15, level: 3, next: 0 }],
    next: 0,
  },
  {
    ago: 16,
    title: "React Query 캐시 무효화",
    category: "frontend",
    tags: ["React"],
    minutes: 65,
    level: 3,
    summary: "변경 후 어떤 쿼리를 무효화해야 하는지 정리했다.",
    points: [
      "쿼리 키를 계층으로 설계하면 범위 무효화가 쉽다.",
      "invalidateQueries는 활성 쿼리만 바로 다시 가져온다.",
    ],
    next: 2,
  },
  {
    ago: 15,
    title: "주간 회고",
    category: null,
    tags: ["회고"],
    minutes: null,
    level: null,
    summary: "지난주보다 복습을 꾸준히 했다.",
    checklist: RETRO_CHECKLIST,
  },
  {
    ago: 14,
    title: "페이지 교체 알고리즘",
    category: "cs",
    tags: ["운영체제"],
    minutes: 55,
    level: 2,
    summary: "FIFO, LRU, LFU를 예제로 비교했다.",
    points: ["LRU는 최근에 쓰지 않은 페이지를 내보낸다."],
    sessions: [{ ago: 11, level: 3, next: 13 }],
    next: 13,
  },
  {
    ago: 12,
    title: "영어 단어 복습",
    category: "english",
    tags: ["단어"],
    minutes: 15,
    level: 3,
    summary: "지난번 외운 단어를 다시 확인했다.",
  },
  {
    ago: 11,
    title: "TypeScript 유틸리티 타입",
    category: "frontend",
    tags: ["TypeScript"],
    minutes: 50,
    level: 4,
    summary: "Partial, Pick, Omit, Record를 직접 구현해 봤다.",
    points: ["매핑된 타입과 keyof로 대부분을 만들 수 있다."],
    next: 1,
  },
  {
    ago: 9,
    title: "투 포인터 연습",
    category: "algorithm",
    tags: ["투 포인터"],
    minutes: 70,
    level: 3,
    summary: "정렬된 배열에서 두 수의 합 문제를 풀었다.",
    points: ["두 포인터가 한 방향으로만 움직여 O(n)이 된다."],
    next: 5,
  },
  {
    ago: 8,
    title: "주간 회고",
    category: null,
    tags: ["회고"],
    minutes: null,
    level: null,
    summary: "알고리즘 공부 시간이 늘었다.",
    checklist: RETRO_CHECKLIST,
  },
  {
    ago: 7,
    title: "서버 컴포넌트와 클라이언트 컴포넌트",
    category: "frontend",
    tags: ["Next.js", "React"],
    minutes: 85,
    level: 2,
    summary:
      "어떤 컴포넌트를 서버에 두고 어떤 것을 클라이언트로 보낼지 정리했다.",
    points: [
      "상태·이벤트가 필요한 곳만 'use client'로 나눈다.",
      "서버 컴포넌트에서 데이터를 가져와 props로 넘긴다.",
    ],
    next: 7,
  },
  {
    ago: 6,
    title: "DNS 동작 방식",
    category: "cs",
    tags: ["네트워크"],
    minutes: 35,
    level: null,
    summary: "도메인 이름이 IP 주소로 바뀌는 과정을 따라가 봤다.",
  },
  {
    ago: 5,
    title: "Reading: 기술 아티클 요약",
    category: "english",
    tags: ["리딩"],
    minutes: 30,
    level: 3,
    summary: "아티클을 읽고 세 문장으로 요약했다.",
  },
  {
    ago: 4,
    title: "DP: 배낭 문제",
    category: "algorithm",
    tags: ["동적 계획법"],
    minutes: 95,
    level: 2,
    summary: "0/1 배낭 문제를 2차원 배열과 1차원 배열로 풀었다.",
    points: ["1차원으로 줄일 때는 무게를 거꾸로 순회한다."],
    next: 1,
  },
  {
    ago: 2,
    title: "폼 접근성 체크리스트",
    category: "frontend",
    tags: ["React"],
    minutes: 40,
    level: 4,
    summary: "입력 폼에서 놓치기 쉬운 접근성 항목을 정리했다.",
    points: [
      "모든 입력에 label을 연결한다.",
      "오류 메시지는 aria-describedby로 입력과 묶는다.",
    ],
    next: 12,
  },
  {
    ago: 1,
    title: "단어장 정리",
    category: "english",
    tags: ["단어"],
    minutes: 20,
    level: null,
    summary: "헷갈리는 단어를 따로 모았다.",
  },
  {
    ago: 1,
    title: "가상 메모리",
    category: "cs",
    tags: ["운영체제"],
    minutes: 60,
    level: 3,
    summary: "페이지 테이블과 TLB의 역할을 정리했다.",
    points: ["TLB는 페이지 테이블 조회를 줄이는 캐시다."],
    next: 2,
  },
  {
    ago: 0,
    title: "오늘의 알고리즘: 스택",
    category: "algorithm",
    tags: ["스택"],
    minutes: 45,
    level: 3,
    summary: "괄호 짝 맞추기 문제를 스택으로 풀었다.",
    points: ["여는 괄호는 넣고, 닫는 괄호가 나오면 짝을 확인하며 꺼낸다."],
    next: 1,
  },
];

function text(value: string) {
  return [{ type: "text" as const, text: value, styles: {} }];
}

function buildContent(template: Template, index: number): EditorDocument {
  let n = 0;
  const id = () => `demo-${index}-${(n += 1)}`;
  const blocks: EditorBlock[] = [
    {
      id: id(),
      type: "paragraph",
      props: {},
      content: text(template.summary),
      children: [],
    },
  ];
  if (template.points) {
    blocks.push({
      id: id(),
      type: "heading",
      props: { level: 2 },
      content: text("핵심 정리"),
      children: [],
    });
    for (const point of template.points) {
      blocks.push({
        id: id(),
        type: "bulletListItem",
        props: {},
        content: text(point),
        children: [],
      });
    }
  }
  for (const [label, checked] of template.checklist ?? []) {
    blocks.push({
      id: id(),
      type: "checkListItem",
      props: { checked },
      content: text(label),
      children: [],
    });
  }
  return { type: "doc", version: EDITOR_DOCUMENT_VERSION, blocks };
}

export function buildDemoSeed(today: ISODate): DemoSeed {
  const daysAgo = (ago: number) => addDays(today, -ago);
  const relative = (offset: number | null | undefined) =>
    offset === null || offset === undefined ? null : addDays(today, offset);
  const oldest = Math.max(...TEMPLATES.map((t) => t.ago));

  return {
    userCreatedOn: daysAgo(oldest + 3),
    categories: CATEGORIES.map((c) => ({ ...c })),
    journals: TEMPLATES.map((template, index) => ({
      title: template.title,
      studyDate: daysAgo(template.ago),
      durationMinutes: template.minutes,
      understandingLevel: template.level,
      categoryKey: template.category,
      tagNames: template.tags,
      content: buildContent(template, index),
      nextReviewDate: relative(template.next),
      sessions: (template.sessions ?? []).map((session) => ({
        reviewedOn: daysAgo(session.ago),
        understandingLevel: session.level,
        memo: session.memo ?? null,
        nextReviewDate: relative(session.next),
      })),
    })),
  };
}
