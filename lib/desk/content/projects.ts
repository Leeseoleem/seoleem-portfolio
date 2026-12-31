import { projectLinks } from '@/lib/desk/links';
import type { ProjectContent } from './types';

/**
 * 프로젝트 창의 글. 핏플과 가라챠토는 PDF 포트폴리오 최종본(2026-12)의 문장을 그대로 옮긴다.
 * 우리두는 최종본에서 "그 외 프로젝트"로 내려가 소개와 개요만 그쪽을 따르고, 사례 두 건은 이전 글을 둔다.
 * 채식어디는 이력서 PDF의 Activities에만 두고 여기서는 다루지 않는다.
 * 수치와 사실은 최종본에 있는 것만 쓴다. 여기서 새로 만들지 않는다. 시점이 있는 수치는 그 시점을 함께 적는다.
 *
 * 대표 화면은 public/shots/에 있는 기기 목업 이미지다. 투명 배경이라 그대로 놓는다.
 */

/** 구조도를 소스 안에서 보기 좋게 적기 위해 앞뒤 빈 줄만 걷어낸다 */
const art = (s: string) => s.replace(/^\n/, '').replace(/\n[ \t]*$/, '');

export const fitpl: ProjectContent = {
  id: 'fitpl',
  name: '핏플',
  slug: 'fitpl',
  tagline: 'AI가 추천한 장소로 일정을 구성하는 플래너 앱',
  pages: [
    {
      kind: 'intro',
      title: '프로젝트 소개',
      summary: '선택한 날짜와 지역에 맞춰 AI가 추천한 장소로 일정을 구성하는 플래너 앱. 기존 React 웹을 React Native WebView 앱으로 확장해 Google Play에 출시',
      stack: ['React', 'TypeScript', 'Vite', 'Tailwind CSS', 'TanStack Query', 'Zustand', 'React Router DOM', 'Storybook', 'React Native (CLI·WebView)'],
      links: projectLinks.fitpl,
      shots: [
        { label: '홈', src: '/shots/fitpl-1.webp' },
        { label: '일정 상세', src: '/shots/fitpl-2.webp' },
      ],
    },
    {
      kind: 'overview',
      title: '개요',
      meta: [
        { label: '기간', value: '2025.05 ~ 진행 중' },
        { label: '상태', value: ['Google Play 정식 출시', 'v2.0.0 리뉴얼 배포'] },
        { label: '팀 구성', value: ['프론트엔드 2인', '백엔드 2인'] },
        { label: '역할', value: ['일정 생성·편집과 일반 로그인 화면 전담', '공통 UI 설계', 'WebView 기반 Android 앱 개발·출시'] },
      ],
    },
    {
      kind: 'diagram',
      title: '서비스 구조',
      // 그림은 가장 긴 줄을 기준으로 가운데 놓인다. 라벨을 상자 옆에 붙이면 그 줄만 오른쪽으로 길어져
      // 상자가 한쪽으로 밀려 보인다. 라벨도 화살표 아래 한 줄로 내려 좌우를 맞춘다.
      // 상자는 선 문자(─│┌┐)가 아니라 +-|로 그린다. 웹폰트의 라틴 서브셋에는 선 문자가 없어
      // 기기에 따라 다른 글꼴에서 끌어오고, 그때 글자와 폭이 달라 상자가 어긋난다
      ascii: art(`
         사용자
            ↓
+-----------------------+
|      React Native     |
|        WebView        |
+-----------+-----------+
            ↑↓
       Bridge RPC
+-----------+-----------+
|       React SPA       |
+-----------+-----------+
            ↓
       Backend API
`),
    },
    {
      kind: 'case',
      title: '공통 헤더',
      heading: '헤더 유형과 노출 정책을 라우트 설정으로 통합',
      parts: [
        { label: '문제', text: '화면별 헤더 분기가 늘면서 헤더 정책 변경 시 여러 페이지를 함께 수정해야 하는 구조. 새 화면을 추가할 때 누락될 여지도 존재' },
        { label: '설계', text: '헤더를 페이지별 관리가 필요 없는, 현재 라우트에 따라 정해지는 공통 UI 정책으로 판단. 라우트 설정 맵에 헤더 유형과 옵션을 정의하고, 구간별 공통 규칙도 설정으로 관리' },
        { label: '타입 제약', text: '모든 필드를 선택적으로 허용하는 대신 Discriminated Union으로 헤더 유형별 옵션 제한' },
        { label: '결과', text: '헤더 구성 정책의 수정 지점을 라우트 설정으로 모으고 화면별 분기 중복 축소' },
        { label: '타입 검증', text: '헤더 유형에 맞지 않는 옵션 조합을 실행 전 TypeScript 컴파일 단계에서 차단' },
      ],
    },
    {
      kind: 'case',
      title: '선택적 재생성',
      heading: '일정 생성 API를 활용해 선택적 재생성 구현',
      parts: [
        { label: '요구사항', text: 'AI 추천 일정 중 마음에 드는 계획은 유지하고 나머지만 다시 추천받는 기능 필요. 별도 재생성 API는 없는 상황' },
        { label: 'API 동작 확인', text: '기존 일정 생성 API가 사용자 추가 계획은 유지하고 나머지 계획만 AI로 생성하는 규칙을 확인하고 활용' },
        { label: '구현', text: '선택한 AI 추천 계획을 toUserPlaceReq로 변환해 isUserAdded: "Y" 부여. 유지할 사용자 계획과 재추천할 슬롯을 구분해 기존 생성 API에 전달' },
        { label: '결과', text: '별도 재생성 API 개발이나 백엔드 수정 없이 프론트엔드에서 선택적 재생성 기능 구현' },
        { label: '화면 처리', text: '재생성 중 유지 카드의 내용은 남겨 두고 다시 추천되는 슬롯만 스켈레톤으로 표시하도록 구성' },
      ],
    },
    {
      kind: 'case',
      title: '웹·네이티브 RPC',
      heading: '웹과 네이티브 호출을 비동기 RPC 규약으로 통합',
      parts: [
        { label: '문제', text: 'WebView 안의 React 웹에서 저장소, 외부 링크, 앱 종료 등 네이티브 기능 호출 필요. 기능마다 메시지와 콜백을 추가하면 처리 방식이 서로 달라지는 문제' },
        { label: '설계', text: '요청을 { id, method, payload } 형식으로 보내고, 응답은 window.__bridgeResolve(id, ok, value)로 반환하는 RPC 규약 정의' },
        { label: '예외·호환 처리', text: '요청별 Promise를 pending Map으로 관리하고 3초 내 응답이 없으면 타임아웃 오류 반환. 후속 메서드는 optional로 두고 지원 여부 확인' },
        { label: '결과', text: '저장소와 외부 링크 등 네이티브 기능을 웹에서 동일한 Promise 인터페이스로 호출하도록 구현' },
        { label: '저장소 어댑터', text: '세션·영속·보안 저장 영역을 수명과 용도에 따라 구분하고 브라우저와 WebView의 구현 차이를 어댑터로 분리' },
      ],
    },
    {
      kind: 'case',
      title: '카카오톡 공유 오류',
      heading: '배포된 Android 앱의 카카오톡 공유 오류 해결',
      parts: [
        { label: '문제', text: 'Google Play 배포 이후 카카오톡 공유가 반응하지 않는 오류 발생. 예외가 여러 계층에서 흡수되어 웹 로그만으로는 원인을 확인하기 어려운 상황' },
        { label: '원인 추적', text: '공유 과정의 URL을 추적해 WebView가 외부 앱 실행용 intent:// URL을 처리하지 못한다는 점 확인' },
        { label: '구현', text: '네이티브에서 해당 URL을 분기해 처리하고 URI를 확인한 뒤 외부 앱을 열도록 수정. 앱 전환 실패에 대비해 웹에 링크 복사 기능 추가' },
        { label: '결과', text: 'WebView와 네이티브 앱의 실행 경계를 수정해 카카오톡 공유 오류 해결' },
        { label: '검증', text: '수정 후 릴리스 빌드를 실기기에서 실행해 공유 동작 확인' },
      ],
    },
  ],
};

export const garachato: ProjectContent = {
  id: 'garachato',
  name: '가라챠토',
  slug: 'garachato',
  tagline: '노래방 일본곡 번역과 곡 정보 서비스',
  pages: [
    {
      kind: 'intro',
      title: '프로젝트 소개',
      summary: 'TJ·금영 노래방에 수록된 일본곡의 제목·가수 번역, 노래방 번호와 관련 정보를 제공하는 서비스. 인기 차트에서 전곡 서비스로 확장해 운영 중',
      stack: ['React', 'TypeScript', 'Vite', 'Tailwind CSS', 'Zustand', 'React Native (CLI·WebView)', 'Next.js (API·Cron)', 'Supabase (PostgreSQL)', 'Gemini API'],
      links: projectLinks.garachato,
      shots: [
        { label: '앱인토스 / TOP 100', src: '/shots/garachato-1.webp' },
        { label: '웹 / 키치 테마', src: '/shots/garachato-2.webp' },
      ],
    },
    {
      kind: 'overview',
      title: '개요',
      meta: [
        { label: '기간', value: '2026.02 ~ 운영 중' },
        { label: '상태', value: '웹, 앱인토스, Google Play 정식 출시' },
        { label: '팀 구성', value: '개인 프로젝트, 1인' },
        { label: '역할', value: '개인 기획·디자인·개발·배포·운영' },
      ],
      note: '앱인토스 누적 접속자 약 2만 명, 앱인토스 성장 프로그램 선정',
    },
    {
      kind: 'diagram',
      title: '서비스 구조',
      ascii: art(`
       Vercel Cron
            ↓
      +-----+-----+
      ↓           ↓
 TJ JSON API   KY HTML
      +-----+-----+
            ↓
       CrawledSong
            ↓
   공통 적재 파이프라인
            ↓
+-----------------------+
|  Supabase PostgreSQL  |
|  songs                |
|  karaoke_tracks       |
|  rank_history         |
|  search_songs RPC     |
+-----------+-----------+
      +-----+-----+
      ↓           ↓
  Vite SPA     Next.js
Web+Toss+Play  Server
`),
    },
    {
      kind: 'case',
      title: '3채널 빌드 구조',
      heading: '세 가지 실행 채널에 대응하는 빌드 구조 설계',
      parts: [
        { label: '문제', text: '기존 Next.js 웹을 앱인토스로 확장하기 위한 SPA 산출물 필요. 이후 Google Play 앱까지 추가하며 뒤로가기, 알림, 저장소와 같은 환경별 기능 관리도 필요' },
        { label: '구조 설계', text: '공통 화면은 유지하고 플랫폼 기능을 인터페이스로 정의. Vite의 @platform 경로 별칭으로 빌드 시 각 구현을 선택하고 결과물을 채널별로 분리' },
        { label: '빌드 자동화', text: '이전 앱인토스 빌드에서 웹 변경이 산출물에 반영되지 않는 문제 경험. Android 빌드에서는 Gradle 태스크가 웹 빌드와 파일 복사를 순서대로 수행하도록 구성' },
        { label: '결과', text: '화면 코드와 채널별 기능을 분리하고 Android 빌드 시 웹 산출물이 함께 갱신되도록 구성' },
        { label: '기존 웹 기능 유지', text: 'Next.js의 곡별 초기 HTML 응답에서 제목·설명·OG 이미지를 제공해 링크 미리보기 기능 유지' },
      ],
    },
    {
      kind: 'case',
      title: '전곡 검색 누락',
      heading: '전곡 확장 후 검색 대상 누락을 확인하고 조회 범위 개선',
      parts: [
        { label: '문제', text: '신곡 알림 요청을 계기로 TOP 100 중심 서비스를 일본곡 전곡으로 확장. 새로 수집한 곡이 목록에는 있지만 검색되지 않는 문제 발생' },
        { label: '원인', text: '전체 곡 데이터와 기존 검색 대상을 대조해, 검색이 상세 정보 가공용 songs 테이블에 연결된 곡만 조회하고 있음을 확인' },
        { label: '개선', text: 'PostgreSQL 함수 search_songs의 조회 범위에 전곡 데이터 포함. 기존 상세 정보와 연결되지 않은 곡도 검색하고 기본 곡 정보를 확인하도록 개선' },
        { label: '결과', text: 'TOP 100에 진입하지 않았거나 상세 정보가 아직 가공되지 않은 곡까지 검색 대상에 포함' },
        { label: '확인 근거', text: '전체 곡 수와 기존 검색 대상의 차이를 대조해 데이터 수집 여부와 실제 검색 노출 범위 구분' },
      ],
      note: '전곡 확장 당시 전체 11,519곡 중 기존 검색 대상 1,319행, 누락 비율 88.5%. 현재 전체 곡 수 또는 검색 실패율이 아님.',
    },
    {
      kind: 'case',
      title: 'AI 가공 단계 분리',
      heading: '기본 번역을 먼저 제공하도록 AI 가공 단계 분리',
      parts: [
        { label: '문제', text: '전곡 데이터 추가로 번역과 소개·난이도 분석이 필요한 곡 증가. 모든 상세 정보가 완성될 때까지 기다리면 한국어 검색과 기본 곡 정보 확인도 미뤄지는 상황' },
        { label: '판단', text: '노래방에서 곡을 찾는 사용자에게 먼저 필요한 정보를 제목과 가수, 번호로 판단. 상세 설명 등의 가공이 완료되기 전에도 기본 정보를 제공하도록 처리 순서 분리' },
        { label: '구현', text: '신규 수집곡의 제목과 가수를 Gemini로 우선 번역하고 곡 소개·난이도 분석은 후속 단계로 분리' },
        { label: '결과', text: '상세 AI 가공의 완료 여부와 기본 검색 가능 여부를 분리해 상세 가공 전에도 한국어로 곡을 찾도록 개선' },
        { label: '선택 근거', text: '전체 데이터를 한 번에 가공하는 대신 사용자가 곡을 찾는 데 필요한 정보를 먼저 제공하도록 우선순위 결정' },
      ],
    },
    {
      kind: 'case',
      title: 'CSS 토큰 재정의',
      heading: '실제 사용처를 기준으로 CSS 토큰의 역할 재정의',
      parts: [
        { label: '문제', text: '색상 값이나 강조색 분류에 따라 이름 붙은 기존 토큰 중 일부 강조색 토큰이 실제로는 배경에만 쓰이는 점 확인. 명칭과 용도가 어긋나 테마에서 변경할 범위를 판단하기 어려운 구조' },
        { label: '설계', text: '색상·모서리·타이포그래피·선 두께를 역할 기반 토큰으로 이관. 컴포넌트는 표현 역할을 참조하고 구체적인 값은 테마에서 정의하도록 분리' },
        { label: '검증', text: '빌드된 CSS에서 신규 유틸리티 생성 여부를 확인하고, 브라우저의 실제 계산값을 이전과 대조. 토큰 값만 덮어써 테마가 변경되는지도 확인' },
        { label: '결과', text: '공통 컴포넌트의 색상과 형태를 토큰 값으로 제어하는 테마 전환 기능 구현' },
        { label: '역할 분리 사례', text: '같은 둥근 모서리 값이라도 알약 형태와 원형 요소의 목적이 다르다고 보고 rounded-full을 pill과 circle 역할로 구분' },
      ],
    },
    {
      kind: 'case',
      title: '내장 웹 실행 경로',
      heading: 'Android 앱 내장 웹 리소스의 실행 경로 설계',
      parts: [
        { label: '요구사항', text: 'Google Play 앱에서 빌드된 SPA를 앱 내부 리소스로 실행하면서 웹 화면과 API의 기존 흐름도 유지 필요' },
        { label: '선택', text: 'WebViewAssetLoader로 내장 리소스를 http://localhost 오리진으로 제공. 로컬 HTTP 서버를 띄우지 않고 WebView의 요청을 가로채는 방식 채택' },
        { label: '경로 처리', text: '실제 파일은 내장 webroot에서 제공하고, 파일 확장자가 없는 SPA 경로는 index.html로 연결. 없는 정적 파일은 404로 응답하고 외부 API 요청은 일반 네트워크 요청으로 처리' },
        { label: '결과', text: '앱 내장 웹 리소스와 SPA 라우팅을 동일 오리진에서 실행하고 외부 서버 요청은 기존 경로로 유지하도록 구성' },
        { label: '선택 근거', text: '기존 localhost 기반 CORS와 localStorage 오리진을 유지하면서 별도 로컬 서버 없이 웹 리소스 실행 가능' },
      ],
    },
  ],
};

export const urido: ProjectContent = {
  id: 'urido',
  name: '우리두',
  slug: 'urido',
  tagline: '커플 챌린지 앱',
  pages: [
    {
      kind: 'intro',
      title: '프로젝트 소개',
      summary: '커플이 함께 미션을 수행하며 캐릭터를 키우는 앱. 핵심 기능을 정의하고 1차 MVP 범위를 선정했으며, 사용자 흐름을 API 요구사항으로 구체화해 백엔드 개발자와 협업하며 프론트엔드 개발 중',
      stack: ['React Native (Expo)', 'TypeScript', 'Expo Router', 'NativeWind v4', 'Zustand', 'TanStack Query', 'Reanimated'],
      links: projectLinks.urido,
      shots: [
        { label: '홈', src: '/shots/urido-1.webp' },
        { label: '룰렛', src: '/shots/urido-2.webp' },
      ],
    },
    {
      kind: 'overview',
      title: '개요',
      meta: [
        { label: '기간', value: '2026.06 ~ 현재' },
        { label: '팀', value: ['프론트엔드 1인', '백엔드 1인'] },
        { label: '역할', value: 'PO, 프론트엔드 개발' },
        { label: '상태', value: '개발 중' },
      ],
    },
    {
      kind: 'diagram',
      title: '서비스 구조',
      ascii: art(`
           사용자
             ↓
+-------------------------+
|   React Native (Expo)   |
+------------+------------+
             |
      +------+------+
      ↓             ↓
 Screen / UX       Auth
      |             |
 Expo Router   OAuth / Token
      |             |
 Query Hooks   Refresh Lock
      |             |
      +------+------+
             ↓
  Mock | Fallback | Live
             ↓
        Backend API
`),
    },
    {
      kind: 'case',
      title: '동시 401 재발급 단일화',
      heading: '동시 401 토큰 재발급 단일화',
      parts: [
        { label: '문제', text: '액세스 토큰은 15분 뒤 만료되고 Refresh Token은 사용할 때마다 새 토큰으로 교체됩니다. 화면에서 여러 API가 동시에 401을 받으면 각 요청이 같은 Refresh Token으로 재발급을 시도해, 첫 요청 이후 나머지가 이미 폐기된 토큰을 사용하며 세션이 끊길 수 있었습니다.' },
        { label: '결정', text: '진행 중인 재발급 Promise를 하나만 유지하고, 뒤따르는 요청은 새 재발급을 시작하지 않고 같은 결과를 기다리도록 했습니다. 401 요청은 재발급 후 한 번만 다시 시도합니다.' },
        { label: '판단 근거', text: '요청을 차례대로 실행하는 것만으로는 각 요청이 다시 Refresh Token을 쓸 수 있어 문제가 남습니다. 필요한 것은 순서가 아니라 여러 요청이 하나의 재발급 결과를 공유하는 것이었습니다. 네트워크 오류는 세션 만료로 보지 않고, 서버가 세션을 거절한 경우에만 토큰을 삭제합니다.' },
        { label: '결과', text: '여러 요청이 동시에 만료돼도 토큰 재발급은 한 번만 수행됩니다. API 계층은 화면 이동을 직접 처리하지 않고 세션 만료 콜백만 전달해 인증 처리와 라우팅도 분리했습니다.' },
      ],
    },
    {
      kind: 'case',
      title: '참여 전 방 확인 API 조율',
      heading: '참여 전 방 확인을 위한 API 계약 조율',
      parts: [
        { label: '문제', text: '초대받은 사람이 방 정보를 먼저 확인하고 참여 여부를 선택하도록 설계했지만, 기존 API로는 참여 요청을 보낸 뒤에야 방 이름을 알 수 있었습니다. 임시로 안내 화면을 참여 이후에 뒀지만, 어느 방인지 모른 채 참여해야 하는 문제가 남았습니다.' },
        { label: '결정', text: '참여 전에 방 정보를 조회하는 API를 제안하고, 방 이름, 인원, 정원, 만료 시각을 응답 예시로 정리해 백엔드에 전달했습니다. 일회용 초대 링크가 미리보기만으로 소진되지 않도록, 실제 참여가 완료됐을 때만 사용 처리하는 조건도 명시했습니다.' },
        { label: '판단 근거', text: '정보를 얻는 요청 자체가 참여를 실행하므로, 화면 문구나 순서를 바꾸는 것만으로는 참여 전 확인이 불가능했습니다. 의도한 사용자 흐름을 구현하려면 API 단계에서 조회와 참여를 분리해야 한다고 판단했습니다.' },
        { label: '결과', text: '추가된 API를 확인 화면에 연동해, 사용자가 방 정보를 본 뒤 입장하기를 눌렀을 때 참여 요청을 보내도록 변경했습니다. 정원이 찬 방은 입장을 막고, 사용할 수 없는 초대는 다른 링크를 입력하도록 안내했습니다.' },
      ],
    },
  ],
};

/** 폴더에 보이는 순서. 브리프 4장의 순서 근거를 따른다 */
export const projectContents: ProjectContent[] = [fitpl, garachato, urido];

export function findProject(id: string): ProjectContent | undefined {
  return projectContents.find((p) => p.id === id);
}
