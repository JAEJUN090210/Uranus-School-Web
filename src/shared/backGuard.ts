let guard: ((event: PopStateEvent) => void) | undefined;

/**
 * 뒤로 가기를 Next.js보다 먼저 받는다. 브라우저는 등록한 순서대로 알려주므로 Next.js가 시작하기 전에 불러야 한다.
 * 나중에 등록하면 Next.js가 화면을 이미 바꾼 뒤라 쓰던 내용을 지킬 수 없다.
 */
export const listenForBack = () =>
  window.addEventListener("popstate", (event) => guard?.(event), { capture: true });

/** 뒤로 가기를 눌렀을 때 먼저 할 일을 정한다. 돌려받은 함수를 부르면 그만둔다. */
export function guardBack(next: (event: PopStateEvent) => void): () => void {
  guard = next;
  return () => {
    guard = undefined;
  };
}
