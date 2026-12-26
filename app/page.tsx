import localFont from 'next/font/local';
import { DeskExperience } from '@/components/desk/DeskExperience';

// 부팅 화면이 바로 쓰는 픽셀 폰트. 같은 파일을 여기서 한 번 더 불러야 이 경로에서만 미리 받는다
const stardust = localFont({
  src: [
    { path: './fonts/PFStardust-Regular.woff', weight: '400', style: 'normal' },
    { path: './fonts/PFStardust-Bold.woff', weight: '700', style: 'normal' },
    { path: './fonts/PFStardust-ExtraBold.woff', weight: '800', style: 'normal' },
  ],
  variable: '--font-stardust',
  display: 'swap',
  fallback: ['Tahoma', 'Malgun Gothic', 'Apple SD Gothic Neo', 'sans-serif'],
});

export default function Home() {
  return (
    <div className={`${stardust.variable} contents`}>
      <DeskExperience />
    </div>
  );
}
