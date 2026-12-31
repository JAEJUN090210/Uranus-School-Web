// @vitest-environment node
import { createHash } from "node:crypto";
import type { Tokens } from "@uranus/shared/server/session";
import { NextRequest } from "next/server";
import { beforeEach, expect, test, vi } from "vitest";
import { POST as send, GET as view } from "@/app/api/developer/[...path]/route";
import { POST as logout } from "@/app/api/developer/logout/route";
import { GET as tryOut } from "@/app/api/try/[...path]/route";
import { finishLogin, startLogin } from "./github";
import { DEVELOPER } from "./realm";

const SITE = "http://localhost:3001";
const HOUR = 60 * 60 * 1000;

let calls: { url: string; method: string; body: Record<string, string>; headers: Headers }[];
let answer: (path: string) => Response;

beforeEach(() => {
  calls = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const path = url.replace("http://localhost:8080", "");
    calls.push({
      url: path,
      method: init.method ?? "GET",
      body: init.body ? JSON.parse(String(init.body)) : {},
      headers: new Headers(init.headers),
    });
    return answer(path);
  });
});

const tokens = (name: string) =>
  Response.json({ accessToken: `a-${name}`, refreshToken: `r-${name}`, expiresIn: 900 });

const ask = (path: string, options: { method?: string; headers?: HeadersInit } = {}) =>
  new NextRequest(`${SITE}${path}`, options);

const withSession = (name: string, expiresIn = HOUR, extra: Record<string, string> = {}) => {
  const session: Tokens = {
    access: `a-${name}`,
    refresh: `r-${name}`,
    expiresAt: Date.now() + expiresIn,
    keep: true,
  };
  const value = Buffer.from(JSON.stringify(session)).toString("base64url");
  return { "x-uranus": "web", cookie: `${DEVELOPER.cookie}=${value}`, ...extra };
};

const at = (path: string) => ({ params: Promise.resolve({ path: path.split("/") }) });

/** 로그인을 시작해 GitHub에 보낸 값과 쿠키를 돌려준다. */
async function start() {
  answer = () => Response.json({ clientId: "client" });
  const response = await startLogin();
  const url = new URL(response.headers.get("location") ?? "");
  const cookie = response.cookies.get("uranus-developer-login");
  return { url, cookie, headers: { cookie: `uranus-developer-login=${cookie?.value}` } };
}

test("GitHub에 보낼 때 확인할 값을 쿠키에 담는다", async () => {
  const { url, cookie } = await start();

  expect(url.origin + url.pathname).toBe("https://github.com/login/oauth/authorize");
  expect(url.searchParams.get("redirect_uri")).toBe(`${SITE}/api/auth/callback`);
  expect(url.searchParams.has("scope")).toBe(false);
  const [state, verifier = ""] = (cookie?.value ?? "").split(".");
  expect(url.searchParams.get("state")).toBe(state);
  expect(url.searchParams.get("code_challenge")).toBe(
    createHash("sha256").update(verifier).digest("base64url"),
  );
  expect(url.search).not.toContain(verifier);
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/api/auth" });
});

test("돌아오면 토큰을 쿠키에만 담고 내 키로 보낸다", async () => {
  const { url, headers } = await start();
  answer = () => tokens("login");
  const response = await finishLogin(
    ask(`/api/auth/callback?code=abc&state=${url.searchParams.get("state")}`, { headers }),
  );

  expect(calls.at(-1)?.url).toBe("/api/v1/developer/auth/github");
  expect(calls.at(-1)?.body).toMatchObject({
    code: "abc",
    redirectUri: `${SITE}/api/auth/callback`,
  });
  expect(response.headers.get("location")).toBe(`${SITE}/keys`);
  expect(response.cookies.get(DEVELOPER.cookie)).toMatchObject({
    httpOnly: true,
    sameSite: "strict",
    path: "/api/developer",
    maxAge: DEVELOPER.maxAge,
  });
  expect(response.cookies.get("uranus-developer-login")?.maxAge).toBe(0);
});

test("우리가 시작하지 않은 로그인은 서버에 보내지 않는다", async () => {
  const { url, headers } = await start();
  const state = url.searchParams.get("state");
  const before = calls.length;
  const results = await Promise.all([
    finishLogin(ask("/api/auth/callback?code=abc&state=other", { headers })),
    finishLogin(ask(`/api/auth/callback?code=abc&state=${state}`)),
    finishLogin(ask("/api/auth/callback?code=abc")),
    finishLogin(ask(`/api/auth/callback?error=access_denied&state=${state}`, { headers })),
  ]);

  expect(results.map((item) => item.headers.get("location"))).toEqual([
    `${SITE}/keys?login=failed`,
    `${SITE}/keys?login=failed`,
    `${SITE}/keys?login=failed`,
    `${SITE}/keys?login=cancelled`,
  ]);
  expect(calls.length).toBe(before);
});

test("서버가 거절하거나 연결할 수 없으면 이유를 알려준다", async () => {
  const { url, headers } = await start();
  const path = `/api/auth/callback?code=abc&state=${url.searchParams.get("state")}`;
  answer = () => Response.json({}, { status: 401 });
  expect((await finishLogin(ask(path, { headers }))).headers.get("location")).toContain("=failed");
  answer = () => Response.json({}, { status: 503 });
  expect((await finishLogin(ask(path, { headers }))).headers.get("location")).toContain(
    "=unavailable",
  );
  expect((await startLogin()).headers.get("location")).toBe(`${SITE}/keys?login=unavailable`);
});

test("개발자의 주소로 토큰을 갱신하고 로그아웃한다", async () => {
  answer = (path) => (path.endsWith("/refresh") ? tokens("new") : Response.json([]));
  const response = await view(
    ask("/api/developer/keys", { headers: withSession("old", 0) }),
    at("keys"),
  );
  expect(response.status).toBe(200);
  expect(calls.map((call) => call.url)).toEqual([
    "/api/v1/developer/auth/refresh",
    "/api/v1/developer/keys",
  ]);
  expect(calls[1]?.headers.get("authorization")).toBe("Bearer a-new");
  expect(response.cookies.get(DEVELOPER.cookie)?.maxAge).toBe(DEVELOPER.maxAge);

  answer = () => new Response(null, { status: 204 });
  const left = await logout(
    ask("/api/developer/logout", { method: "POST", headers: withSession("bye") }),
  );
  expect(calls.at(-1)?.url).toBe("/api/v1/developer/auth/logout");
  expect(left.cookies.get(DEVELOPER.cookie)?.maxAge).toBe(0);
});

test("포털에서 쓰는 주소만 넘기고, 접속한 주소도 알려준다", async () => {
  answer = () => Response.json({});
  const headers = withSession("ok", HOUR, { "x-forwarded-for": "203.0.113.7" });
  for (const path of ["me", "keys", "keys/1a-2b/usage"]) {
    expect((await view(ask(`/api/developer/${path}`, { headers }), at(path))).status).toBe(200);
  }
  expect(calls.at(-1)?.headers.get("x-forwarded-for")).toBe("203.0.113.7");
  const before = calls.length;
  for (const path of ["auth/refresh", "keys/1/other", "keys/../me", "operator"]) {
    expect((await view(ask("/api/developer/x", { headers }), at(path))).status).toBe(404);
  }
  const foreign = { cookie: headers.cookie };
  expect(
    (await send(ask("/api/developer/keys", { method: "POST", headers: foreign }), at("keys")))
      .status,
  ).toBe(403);
  expect(calls.length).toBe(before);
});

test("시험해 보기는 적은 키로만 부르고 로그인은 쓰지 않는다", async () => {
  answer = () => Response.json({ code: "API_MINUTE_LIMIT" }, { status: 429 });
  const headers = withSession("me", HOUR, { "x-api-key": "uranus_k", "x-school-code": "AAAA2222" });
  const response = await tryOut(
    ask("/api/try/timetable?grade=1&number=2", { headers }),
    at("timetable"),
  );

  expect(response.status).toBe(429);
  expect(calls[0]?.url).toBe("/api/open/v1/timetable?grade=1&number=2");
  expect(calls[0]?.headers.get("authorization")).toBe("Bearer uranus_k");
  expect(calls[0]?.headers.get("x-school-code")).toBe("AAAA2222");

  expect((await tryOut(ask("/api/try/school"), at("school"))).status).toBe(403);
  expect((await tryOut(ask("/api/try/x", { headers }), at("../v1/admin"))).status).toBe(404);
  expect(calls.length).toBe(1);
});
