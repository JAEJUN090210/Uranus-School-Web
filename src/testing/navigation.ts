import { useSyncExternalStore } from "react";
// 실제로도 Next.js보다 먼저 실행된다.
import "@/instrumentation-client";

const listeners = new Set<() => void>();
const tell = () => {
  for (const listener of listeners) listener();
};
for (const name of ["pushState", "replaceState"] as const) {
  const original = window.history[name].bind(window.history);
  window.history[name] = (...args) => {
    original(...args);
    tell();
  };
}
window.addEventListener("popstate", tell);

/** next/navigation을 대신한다. Next.js처럼 주소가 바뀌면 화면에 알려준다. */
export const useSearchParams = () =>
  new URLSearchParams(
    useSyncExternalStore(
      (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      () => window.location.search,
    ),
  );
