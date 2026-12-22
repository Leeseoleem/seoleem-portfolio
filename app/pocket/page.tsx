import type { Metadata } from 'next';
import { Jua } from 'next/font/google';
import { PocketExperience } from '@/components/pocket/PocketExperience';

/** 둥근 한글 글꼴. 방의 말랑한 모양에 맞춘다. 이 경로에서만 받는다 */
const round = Jua({ weight: '400', subsets: ['latin'], variable: '--font-round', display: 'swap' });

/** 개편 시제품. 확정되면 첫 화면(app/page.tsx)을 대신한다. 그 전에는 검색에 잡히지 않게 둔다 */
export const metadata: Metadata = {
  title: 'seoleem pocket',
  robots: { index: false, follow: false },
};

export default function PocketPage() {
  return (
    <div className={round.variable}>
      <PocketExperience />
    </div>
  );
}
