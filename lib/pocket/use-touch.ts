import { useSyncExternalStore } from 'react';

/** 손가락으로 쓰는 기기. 화면 크기가 아니라 입력 방식으로 본다 */
export const TOUCH_QUERY = '(pointer: coarse)';

function subscribe(onChange: () => void) {
  const query = window.matchMedia(TOUCH_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

export const useIsTouch = () =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(TOUCH_QUERY).matches,
    () => false,
  );
