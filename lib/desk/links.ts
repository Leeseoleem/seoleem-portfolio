import type { ExternalLink, ProjectId } from '@/lib/desk/content/types';

/**
 * 바깥으로 나가는 링크. 핸드폰 독과 프로젝트 창이 쓴다.
 * 주소는 한 곳에서만 관리하고, 이력서 PDF에 걸린 것과 같은 값이다.
 * LinkedIn 주소에는 한글이 들어 있어 퍼센트 인코딩된 형태로 둔다.
 */
export const links = {
  github: 'https://github.com/Leeseoleem',
  velog: 'https://velog.io/@leeseoleem1014',
  linkedin: 'https://www.linkedin.com/in/%EC%84%9C%EB%A6%BC-%EC%9D%B4-84944a355',
  email: 'mailto:leeseorim0029@gmail.com',
} as const;

/**
 * 프로젝트 소개 장에 붙는 외부 링크. 주소는 포트폴리오 PDF에 걸린 것과 같다.
 * 우리두는 아직 출시 전이라 링크가 없다.
 */
export const projectLinks: Record<ProjectId, ExternalLink[]> = {
  fitpl: [{ label: 'Google Play', href: 'https://play.google.com/store/apps/details?id=com.bluehp.fitpl' }],
  garachato: [
    { label: '웹', href: 'https://garachato-karaoke-chart.vercel.app/' },
    { label: '앱인토스', href: 'https://tossminiapp.com/s/DobXfotl' },
    { label: 'Google Play', href: 'https://play.google.com/store/apps/details?id=com.karachato.android' },
  ],
  urido: [],
};

/**
 * 폰 앱 타일을 눌렀을 때 갈 곳. 출시된 서비스는 실제 서비스로 보낸다.
 * 여기 없는 프로젝트(우리두, 출시 전)는 모니터의 프로젝트 창을 연다.
 */
export const phoneTileHref: Partial<Record<ProjectId, string>> = {
  fitpl: projectLinks.fitpl[0].href,
  garachato: projectLinks.garachato[0].href,
};
