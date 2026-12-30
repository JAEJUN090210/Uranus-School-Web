import { vi } from "vitest";

export interface Call {
  method: string;
  /** /api 다음 부분. */
  path: string;
  body: unknown;
}

/** 요청을 거절할 때 던진다. 연결이 끊긴 것처럼 하려면 status를 502로 한다. */
export class Refusal extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

export const DISCONNECTED = new Refusal(502, "SERVER_UNAVAILABLE");

/** 웹 서버의 /api를 대신한다. */
export function mockApi(answer: (call: Call) => unknown) {
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    try {
      const data = await answer({
        method: init.method ?? "GET",
        path: url.replace("/api", ""),
        body,
      });
      return data === null ? new Response(null, { status: 204 }) : Response.json(data);
    } catch (error) {
      if (!(error instanceof Refusal)) throw error;
      return Response.json({ code: error.code }, { status: error.status });
    }
  });
}
