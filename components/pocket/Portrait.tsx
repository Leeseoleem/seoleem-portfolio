/** 이름 단추와 소개 카드에 쓰는 얼굴. 방의 주인공 모델(lib/pocket/avatar.ts)이 웃는 모습을 정면에서 찍은 그림이라, 모델의 얼굴을 바꾸면 이것도 다시 찍어야 한다 */
export function Portrait() {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="pk-portrait" src="/pocket/me.webp" alt="" width={288} height={288} draggable={false} />;
}
