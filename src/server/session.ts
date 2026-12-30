import "server-only";
import type { NextRequest, NextResponse } from "next/server";
import { apiUrl } from "./config";

/** 로그인 정보. 브라우저의 코드가 읽을 수 없는 쿠키에만 들어 있다. */
export interface Tokens {
  access: string;
  refresh: string;
  /** 액세스 토큰이 끝나는 시각(ms). */
  expiresAt: number;
  /** 브라우저를 닫아도 로그인을 유지하는지. */
  keep?: boolean;
}

/** 로그인하는 사람의 종류. 쿠키를 따로 두어 한 브라우저에서 함께 로그인할 수 있다. */
export interface Realm {
  cookie: string;
  /** 쿠키를 보내는 주소. */
  path: string;
  /** 로그인 유지를 고르면 유지하는 시간(초). 없으면 늘 브라우저를 닫을 때 끝난다. */
  maxAge?: number;
}

export const OPERATOR: Realm = { cookie: "uranus-operator", path: "/api/operator" };

/** 교사와 학교 관리자. */
export const TEACHER: Realm = {
  cookie: "uranus-teacher",
  path: "/api/teacher",
  maxAge: 30 * 24 * 60 * 60,
};

/** 액세스 토큰이 이만큼 남았으면 미리 갱신한다. */
const MARGIN = 30 * 1000;

export function readTokens(request: NextRequest, realm: Realm): Tokens | undefined {
  const value = request.cookies.get(realm.cookie)?.value;
  if (!value) return undefined;
  try {
    const { access, refresh, expiresAt, keep } = JSON.parse(
      Buffer.from(value, "base64url").toString(),
    );
    return typeof access === "string" &&
      typeof refresh === "string" &&
      typeof expiresAt === "number"
      ? { access, refresh, expiresAt, keep: keep === true }
      : undefined;
  } catch {
    return undefined;
  }
}

export function writeTokens(response: NextResponse, realm: Realm, tokens: Tokens | undefined) {
  response.cookies.set({
    name: realm.cookie,
    value: tokens ? Buffer.from(JSON.stringify(tokens)).toString("base64url") : "",
    path: realm.path,
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    maxAge: tokens ? (tokens.keep ? realm.maxAge : undefined) : 0,
  });
}

/** 서버가 준 토큰 응답을 쿠키에 담을 모양으로 바꾼다. */
export function toTokens(body: {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}): Tokens {
  return {
    access: body.accessToken,
    refresh: body.refreshToken,
    expiresAt: Date.now() + body.expiresIn * 1000,
  };
}

export const isFresh = (tokens: Tokens) => tokens.expiresAt - Date.now() > MARGIN;

/**
 * 갱신 토큰은 한 번만 쓸 수 있고, 다시 쓰면 서버가 유출로 보고 로그인을 끊는다.
 * 브라우저가 여러 요청을 함께 보내거나 새 쿠키를 받기 전에 또 보낼 수 있으므로,
 * 같은 토큰의 갱신은 한 번만 하고 잠시 동안 같은 결과를 돌려준다.
 */
const refreshing = new Map<string, Promise<Tokens | undefined>>();
const KEEP = 60 * 1000;

/** 로그인이 끝났으면 undefined이다. 서버에 연결할 수 없으면 예외를 던지고 로그인은 그대로 둔다. */
export function refreshTokens(refresh: string): Promise<Tokens | undefined> {
  const running = refreshing.get(refresh);
  if (running) return running;
  const result = requestTokens(refresh);
  refreshing.set(refresh, result);
  const forget = () => refreshing.delete(refresh);
  result.then(() => setTimeout(forget, KEEP).unref(), forget);
  return result;
}

async function requestTokens(refresh: string): Promise<Tokens | undefined> {
  const response = await fetch(apiUrl("/auth/refresh"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ refreshToken: refresh }),
    cache: "no-store",
  });
  if (response.ok) return toTokens(await response.json());
  if (response.status === 401) return undefined;
  throw new Error(`갱신하지 못했습니다 (${response.status})`);
}
