/**
 * 이 브라우저의 저장 공간. 막아 두었거나 가득 차도 화면은 계속 쓸 수 있게, 저장하지 못한 것은 창을 닫을 때까지 기억한다.
 */
const memory = new Map<string, string>();

export const storage = {
  get: (key: string): string | null => {
    const kept = memory.get(key);
    if (kept !== undefined) return kept;
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
      memory.delete(key);
    } catch {
      memory.set(key, value);
    }
  },
  remove: (key: string) => {
    memory.delete(key);
    try {
      localStorage.removeItem(key);
    } catch {
      // 막혀 있으면 저장된 것도 없다.
    }
  },
  keys: (): string[] => {
    try {
      return [...new Set([...Object.keys(localStorage), ...memory.keys()])];
    } catch {
      return [...memory.keys()];
    }
  },
};

/**
 * 연결이 끊겨도 볼 수 있게 마지막으로 받은 자료를 이 브라우저에 저장한다.
 * 주마다 하나씩 쌓이므로 max개를 넘으면 오래된 것부터 지운다.
 */
export interface Entry<T> {
  /** 서버에서 받은 시각. */
  at: number;
  data: T;
}

/** 저장한 내용이 없거나 망가졌으면 undefined이다. */
export const readSaved = <T>(key: string): T | undefined => {
  try {
    return JSON.parse(storage.get(key) ?? "null") ?? undefined;
  } catch {
    return undefined;
  }
};

export function savedStore(prefix: string, max = 40) {
  const keys = () => storage.keys().filter((key) => key.startsWith(prefix));
  return {
    load: <T>(name: string) => readSaved<Entry<T>>(prefix + name),

    save: (name: string, data: unknown) => {
      storage.set(prefix + name, JSON.stringify({ at: Date.now(), data }));
      const old = keys()
        .map((key) => ({ key, at: readSaved<Entry<unknown>>(key)?.at ?? 0 }))
        .sort((a, b) => b.at - a.at)
        .slice(max);
      for (const { key } of old) storage.remove(key);
    },

    clear: () => {
      for (const key of keys()) storage.remove(key);
    },
  };
}
