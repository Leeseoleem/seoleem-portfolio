import type { ReactNode } from 'react';
import type { ZoomTarget } from '@/stores/useDeskStore';

/** 메뉴 그림. 선 없이 둥근 덩어리만으로 그린다 */
const shapes: Record<ZoomTarget, ReactNode> = {
  monitor: (
    <>
      <rect x="3" y="4" width="18" height="13" rx="3.5" />
      <rect x="8" y="18" width="8" height="2.6" rx="1.3" />
    </>
  ),
  notebook: <path d="M15.6 3.9a2.6 2.6 0 0 1 3.7 0l.8.8a2.6 2.6 0 0 1 0 3.7L9.6 18.9 4.9 20.3a1 1 0 0 1-1.2-1.2l1.4-4.7Z" />,
  docs: <path d="M7.5 3h6.2c.7 0 1.4.3 1.9.8l2.6 2.6c.5.5.8 1.2.8 1.9v10.2a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 18.5V5.5A2.5 2.5 0 0 1 7.5 3Zm1.7 8.2a1 1 0 0 0 0 2h5.6a1 1 0 0 0 0-2Zm0 4a1 1 0 0 0 0 2h3.6a1 1 0 0 0 0-2Z" fillRule="evenodd" />,
  phone: <path d="M3.5 7.5A2.5 2.5 0 0 1 6 5h12a2.5 2.5 0 0 1 2.5 2.5v.3L12.6 12.6a1.2 1.2 0 0 1-1.2 0L3.5 7.8Zm0 2.6 7 4.2a3 3 0 0 0 3 0l7-4.2v6.4A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5Z" />,
};

export function MenuIcon({ id }: { id: ZoomTarget }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
      {shapes[id]}
    </svg>
  );
}
