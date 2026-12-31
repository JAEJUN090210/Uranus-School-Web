import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

const go = (url: string) => {
  window.history.pushState(null, "", url);
  for (const listener of listeners) listener();
};

const useUrl = (read: () => string) =>
  useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, read);

const router = { push: go, replace: go };

/** next/navigation을 대신한다. */
export const useRouter = () => router;
export const usePathname = () => useUrl(() => window.location.pathname);
export const useSearchParams = () => new URLSearchParams(useUrl(() => window.location.search));
