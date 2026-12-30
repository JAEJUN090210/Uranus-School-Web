import type { ApiError } from "./errors";

/** 웹 서버의 /api에 요청한다. 토큰은 쿠키에 있어 여기에서 다루지 않는다. */
export async function request<T>(
  method: "GET" | "POST" | "PUT" | "DELETE",
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: {
        // 다른 사이트의 요청과 구분한다.
        "x-uranus": "web",
        ...headers,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw { kind: "network" } satisfies ApiError;
  }
  const text = await response.text();
  const data = text ? parse(text) : null;
  if (response.ok) return data as T;
  const { code = "", detail = "" } = (data ?? {}) as { code?: string; detail?: string };
  if (code === "SESSION_EXPIRED" || code === "UNAUTHENTICATED") {
    throw { kind: "sessionExpired" } satisfies ApiError;
  }
  if (response.status >= 502 && response.status <= 504) {
    throw { kind: "network" } satisfies ApiError;
  }
  throw {
    kind: "api",
    status: response.status,
    code,
    message: detail,
    details: data,
  } satisfies ApiError;
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
