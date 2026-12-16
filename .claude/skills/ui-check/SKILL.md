---
name: ui-check
description: moa 개발 서버를 띄우고 바뀐 화면을 모바일·데스크톱 × 라이트·다크 4가지로 스크린샷을 찍어 SCREENS.md·DESIGN.md·와이어프레임과 다른 점을 보고한다. UI를 바꾼 뒤, "/ui-check", "화면 확인해줘"일 때 쓴다.
argument-hint: [경로 ...] (예. /journals /dashboard)
---

# /ui-check — 화면 확인

## 1. 대상 경로

인자로 받은 경로를 쓴다. 없으면 `git diff --name-only develop...HEAD`에서 `src/app/**/page.tsx`가 바뀐 라우트를 고른다. 공용 컴포넌트만 바뀌었으면 그 컴포넌트를 쓰는 대표 화면 1~2개를 고른다.

## 2. 개발 서버

다른 작업과 겹치지 않게 포트 3123을 쓰고 백그라운드로 띄운다.

```bash
pnpm dev --port 3123
```

`curl -s -o /dev/null -w "%{http_code}" http://localhost:3123/`이 200이 될 때까지 기다린다. 로그인이 필요한 화면은 테스트 계정(TASK-013 이후) 또는 로컬 시드 계정으로 로그인한다.

## 3. 스크린샷 4장

Playwright MCP로 경로마다 찍는다. 파일은 `.playwright-mcp/` 아래에 저장한다 (gitignore됨).

| 이름                       | 뷰포트   | 색 모드 |
| -------------------------- | -------- | ------- |
| `<slug>-mobile-light.png`  | 390×844  | light   |
| `<slug>-mobile-dark.png`   | 390×844  | dark    |
| `<slug>-desktop-light.png` | 1280×800 | light   |
| `<slug>-desktop-dark.png`  | 1280×800 | dark    |

- 뷰포트: `browser_resize`, 색 모드: `browser_emulate_media`의 `colorScheme`
- 각 경로에서 `browser_console_messages`(level `warning`)로 경고·오류도 확인한다.
- 찍은 이미지는 Read로 직접 본다.

## 4. 대조

`docs/SCREENS.md`의 해당 화면 섹션과 `docs/DESIGN.md`를 기준으로 본다.

- 구성 요소·순서·상태(빈 상태, 로딩, 오류)가 SCREENS.md와 맞는가
- 모바일 하단 탭(홈·기록·+·복습·분석), 데스크톱 사이드바가 맞는가
- 색이 토큰대로인가, 다크에서 대비가 무너진 곳은 없는가
- 토큰·공용 컴포넌트를 쓰는가: 카드·안내 블록·빈 상태·스켈레톤이 다른 화면의 같은 요소와 모양(라운드·여백·글자 단계)이 같은가 (DESIGN.md §3·§4·§5)
- 화면 종류에 맞는 페이지 폭인가: 목록·상세·설정·분석·복습 768, 대시보드·캘린더·에디터 1024, 본문 읽기 폭 680 (DESIGN.md §8 표). 데스크톱 스크린샷에서 본문 폭이 같은 종류의 다른 화면과 같은가
- 터치 영역 44px, 본문 15px, 포커스 링이 보이는가
- 마스코트가 DESIGN.md §6이 허용한 자리에만 있는가
- 텍스트가 해요체인가, 잘리거나 넘치는 곳은 없는가

## 5. 보고

```
/ui-check — <경로들>
스크린샷: <절대 경로 목록>
콘솔: 오류 0 · 경고 0
문서와 다른 점
- <화면> <모드>: <무엇이> <어떻게 다른지> (SCREENS §N)
```

다른 점이 없으면 "없음". 끝나면 띄운 개발 서버를 자신이 시작한 task id로 종료한다.
