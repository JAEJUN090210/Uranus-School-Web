// jsdom에는 크기 변화를 알려주는 기능이 없다. SEED 버튼이 누르는 효과를 계산할 때 쓴다.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// jsdom에는 스크롤이 없다. 최신 브라우저처럼 Promise를 돌려주어, effect의 정리 함수로 잘못 쓰면 테스트가 실패하게 한다.
if (typeof Element !== "undefined") {
  const scroll = () => Promise.resolve() as never;
  Element.prototype.scrollTo = scroll;
  Element.prototype.scrollIntoView = scroll;
}
