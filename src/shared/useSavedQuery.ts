import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import type { savedStore } from "./saved";

const CHECK_EVERY = 5 * 60 * 1000;

/**
 * 저장해 둔 내용을 먼저 보여주고, 화면으로 돌아올 때와 5분마다 바뀌었는지 확인한다.
 * 받을 때마다 다시 저장하므로 연결이 끊겨도 마지막 내용을 볼 수 있다. store가 없으면 열려 있는 동안만 기억한다.
 */
export function useSavedQuery<T>(options: {
  /** 저장할 때 쓰는 이름. undefined이면 아직 불러올 것이 없다. */
  name: string | undefined;
  store?: Pick<ReturnType<typeof savedStore>, "load" | "save">;
  fetch: () => Promise<T>;
  enabled?: boolean;
  /** 다시 물어도 소용없는 오류인지. 그러면 저절로 확인하지 않는다. */
  isFinal?: (error: unknown) => boolean;
}) {
  const { name, store, fetch, enabled = true, isFinal } = options;
  const last = useMemo(() => (name ? store?.load<T>(name) : undefined), [name, store]);
  return useQuery({
    queryKey: [name],
    queryFn: async () => {
      const data = await fetch();
      store?.save(name as string, data);
      return data;
    },
    enabled: enabled && name !== undefined,
    initialData: last?.data,
    initialDataUpdatedAt: last?.at,
    // 컴퓨터 시계가 뒤로 맞춰져 저장한 시각이 미래여도 켤 때 확인한다.
    refetchOnMount: "always",
    refetchInterval: (query) =>
      query.state.error && isFinal?.(query.state.error) ? false : CHECK_EVERY,
    refetchOnWindowFocus: (query) =>
      query.state.error && isFinal?.(query.state.error) ? false : "always",
    // 끊긴 것을 브라우저가 짐작하게 두지 않고 직접 보내 본다.
    networkMode: "always",
  });
}
