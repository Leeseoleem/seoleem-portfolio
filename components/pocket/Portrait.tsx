/** 폰 단추와 소개 카드에 쓰는 캐릭터 얼굴. 방의 캐릭터처럼 짧은 단발에 둥근 안경이다 */
export function Portrait() {
  return (
    <svg className="pk-portrait" viewBox="0 0 64 64" aria-hidden="true">
      <path className="pk-portrait__hood" d="M12 64c1-9 9-13 20-13s19 4 20 13Z" />
      <path className="pk-portrait__hair" d="M32 7C17 7 9 17 9 31c0 9 2 16 6 20h34c4-4 6-11 6-20C55 17 47 7 32 7Z" />
      <path className="pk-portrait__skin" d="M17 31c4-1 8-4 10-8 5 5 13 8 20 8v6c0 9-6 16-15 16s-15-7-15-16Z" />
      <g className="pk-portrait__line">
        <circle cx="24" cy="38" r="6.6" />
        <circle cx="40" cy="38" r="6.6" />
        <path d="M30.4 37.4q1.6-1.2 3.2 0M29 47q3 2.4 6 0" />
      </g>
      <g className="pk-portrait__eye">
        <circle cx="24" cy="38.5" r="2.2" />
        <circle cx="40" cy="38.5" r="2.2" />
      </g>
    </svg>
  );
}
