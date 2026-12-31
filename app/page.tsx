import { Jua } from 'next/font/google';
import { PocketExperience } from '@/components/pocket/PocketExperience';

/** 둥근 한글 글꼴. 방의 말랑한 모양에 맞춘다. 이 경로에서만 받는다 */
const round = Jua({ weight: '400', subsets: ['latin'], variable: '--font-round', display: 'swap' });

export default function Home() {
  return (
    <div className={round.variable}>
      <PocketExperience />
    </div>
  );
}
