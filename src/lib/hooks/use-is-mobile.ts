import { useSyncExternalStore } from "react";

/** Tailwind `sm`(40rem) 미만. DESIGN §8의 모바일 기준과 같다. */
const MOBILE_QUERY = "(width < 40rem)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(MOBILE_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** 이벤트 핸들러에서 지금 폭을 확인할 때 쓴다. 렌더에서는 useIsMobile을 쓴다. */
export function isMobileViewport() {
  return window.matchMedia(MOBILE_QUERY).matches;
}

/** 서버와 hydration 첫 렌더는 false다. 그동안의 화면은 CSS(`sm:`)로 맞춘다. */
export function useIsMobile() {
  return useSyncExternalStore(subscribe, isMobileViewport, () => false);
}
