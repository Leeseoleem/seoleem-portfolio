import type { Metadata } from 'next';
import { PocketExperience } from '@/components/pocket/PocketExperience';

/** 개편 시제품. 확정되면 첫 화면(app/page.tsx)을 대신한다. 그 전에는 검색에 잡히지 않게 둔다 */
export const metadata: Metadata = {
  title: 'seoleem pocket',
  robots: { index: false, follow: false },
};

export default function PocketPage() {
  return <PocketExperience />;
}
