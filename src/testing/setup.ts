// jsdom에는 크기 변화를 알려주는 기능이 없다. SEED 버튼이 누르는 효과를 계산할 때 쓴다.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
