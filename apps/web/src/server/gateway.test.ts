// @vitest-environment node

import type { Tokens } from "@uranus/shared/server/session";
import { NextRequest } from "next/server";
import { beforeEach, expect, test, vi } from "vitest";
import { POST as login } from "@/app/api/operator/login/route";
import { POST as logout } from "@/app/api/operator/logout/route";
import { GET as me } from "@/app/api/operator/me/route";
import { POST as password } from "@/app/api/operator/password/route";
import { POST as createSchool, GET as schools } from "@/app/api/operator/schools/[[...path]]/route";
import { GET as student } from "@/app/api/student/[...path]/route";
import { GET as look, DELETE as remove, POST as send } from "@/app/api/teacher/[...path]/route";
import { POST as teacherLogin } from "@/app/api/teacher/login/route";
import { OPERATOR, TEACHER } from "./realms";

const API = "http://localhost:8080/api/v1";
const HOUR = 60 * 60 * 1000;

/** 서버가 받은 요청. */
let calls: { url: string; method: string; body: unknown; token: string | null }[];
let answer: (path: string, body: never) => Response | Promise<Response>;

const json = (status: number, body: unknown) => Response.json(body, { status });
const tokenAnswer = (name: string, mustChangePassword = false) =>
  json(200, {
    accessToken: `access-${name}`,
    refreshToken: `refresh-${name}`,
    expiresIn: 900,
    mustChangePassword,
  });

beforeEach(() => {
  calls = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    const token = new Headers(init.headers).get("authorization");
    calls.push({ url: url.replace(API, ""), method: init.method ?? "GET", body, token });
    return answer(url.replace(API, ""), body as never);
  });
});

/** 같은 갱신 토큰의 결과를 잠시 기억하므로 테스트마다 다른 이름을 쓴다. */
let count = 0;
const tokens = (expiresIn = HOUR): Tokens => {
  const name = `t${++count}`;
  return {
    access: `access-${name}`,
    refresh: `refresh-${name}`,
    expiresAt: Date.now() + expiresIn,
  };
};

const ask = (
  path: string,
  options: { method?: string; body?: unknown; session?: Tokens; foreign?: boolean } = {},
) => {
  const headers = new Headers(options.foreign ? {} : { "x-uranus": "web" });
  if (options.session) {
    const value = Buffer.from(JSON.stringify(options.session)).toString("base64url");
    headers.set("cookie", `${OPERATOR.cookie}=${value}`);
  }
  return new NextRequest(`https://uranus.test${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
};
const cookieOf = (response: Response) => response.headers.get("set-cookie") ?? "";
const savedTokens = (response: Response): Tokens =>
  JSON.parse(Buffer.from(cookieOf(response).match(/=([^;]+)/)?.[1] ?? "", "base64url").toString());
const at = (...path: string[]) => ({ params: Promise.resolve({ path }) });

test("로그인하면 토큰을 읽을 수 없는 쿠키에만 담고, 브라우저를 닫으면 끝나게 한다", async () => {
  answer = () => tokenAnswer("new", true);
  const body = { loginId: "operator", password: "pw", schoolCode: "CODE2345" };
  const response = await login(ask("/api/operator/login", { method: "POST", body }));

  expect(await response.json()).toEqual({ mustChangePassword: true });
  expect(calls[0]?.body, "정한 입력만 보낸다").toEqual({ loginId: "operator", password: "pw" });
  expect(savedTokens(response)).toMatchObject({ access: "access-new", refresh: "refresh-new" });
  const cookie = cookieOf(response);
  expect(cookie).toContain("HttpOnly");
  expect(cookie).toContain("SameSite=strict");
  expect(cookie).toContain("Path=/api/operator");
  expect(cookie).not.toMatch(/Max-Age|Expires/);
});

test("운영할 때는 https에서만 쿠키를 보낸다", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("URANUS_API_URL", "http://localhost:8080/");
  answer = () => tokenAnswer("secure");
  const response = await login(
    ask("/api/operator/login", { method: "POST", body: { loginId: "operator", password: "p" } }),
  );
  expect(cookieOf(response)).toContain("Secure");
  vi.unstubAllEnvs();
});

test("로그인하지 못하면 이유를 넘기고 쿠키를 만들지 않는다", async () => {
  answer = () => json(401, { code: "INVALID_CREDENTIALS" });
  const response = await login(
    ask("/api/operator/login", { method: "POST", body: { loginId: "operator", password: "p" } }),
  );
  expect(response.status).toBe(401);
  expect(await response.json()).toEqual({ code: "INVALID_CREDENTIALS" });
  expect(cookieOf(response)).toBe("");
});

test("다른 사이트가 보낸 요청은 서버에 넘기지 않는다", async () => {
  const foreign = { method: "POST", body: {}, foreign: true, session: tokens() };
  for (const response of [
    await login(ask("/api/operator/login", foreign)),
    await logout(ask("/api/operator/logout", foreign)),
    await password(ask("/api/operator/password", foreign)),
    await createSchool(ask("/api/operator/schools", foreign), at()),
  ]) {
    expect(response.status).toBe(403);
  }
  expect(calls).toEqual([]);
});

test("로그인한 사람의 요청을 토큰과 함께 넘기고, 정한 범위 밖의 주소는 거절한다", async () => {
  answer = () => json(200, [{ id: "a" }]);
  const session = tokens();
  const response = await schools(
    ask("/api/operator/schools/a-1/admins?x=1", { session }),
    at("a-1", "admins"),
  );
  expect(await response.json()).toEqual([{ id: "a" }]);
  expect(calls[0]).toMatchObject({
    url: "/operator/schools/a-1/admins?x=1",
    token: `Bearer ${session.access}`,
  });
  expect(cookieOf(response), "토큰이 그대로면 쿠키도 그대로 둔다").toBe("");

  for (const path of [["..", "admin"], ["a/../../admin"], ["a", "%2e%2e"], ["a?b"]]) {
    expect((await schools(ask("/api/operator/schools/x", { session }), at(...path))).status).toBe(
      404,
    );
  }
  expect(calls).toHaveLength(1);
});

test("쿠키가 없거나 망가졌으면 서버에 묻지 않고 로그인이 끝났다고 답한다", async () => {
  const broken = ask("/api/operator/me");
  broken.cookies.set(OPERATOR.cookie, "%%%");
  for (const request of [ask("/api/operator/me"), broken]) {
    const response = await me(request);
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ code: "SESSION_EXPIRED" });
    expect(cookieOf(response)).toContain("Max-Age=0");
  }
  expect(calls).toEqual([]);
});

test("여러 요청이 함께 와도 갱신은 한 번만 하고, 예전 쿠키로 늦게 온 요청도 이어 준다", async () => {
  const session = tokens(-1);
  answer = (path) => (path === "/auth/refresh" ? tokenAnswer("renewed") : json(200, {}));
  const ask3 = () => me(ask("/api/operator/me", { session }));
  const responses = await Promise.all([ask3(), ask3(), ask3()]);
  responses.push(await ask3());

  expect(calls.filter(({ url }) => url === "/auth/refresh")).toHaveLength(1);
  expect(calls.filter(({ url }) => url === "/auth/me").map(({ token }) => token)).toEqual(
    Array(4).fill("Bearer access-renewed"),
  );
  for (const response of responses) {
    expect(savedTokens(response).refresh).toBe("refresh-renewed");
  }
});

test("서버가 토큰을 거절하면 한 번 갱신해 다시 보내고, 갱신도 안 되면 로그인을 끝낸다", async () => {
  let refused = false;
  answer = (path) => {
    if (path === "/auth/refresh") return tokenAnswer("again");
    refused = !refused;
    return refused ? json(401, { code: "UNAUTHENTICATED" }) : json(200, { ok: true });
  };
  const response = await me(ask("/api/operator/me", { session: tokens() }));
  expect(await response.json()).toEqual({ ok: true });
  expect(savedTokens(response).access).toBe("access-again");

  answer = () => json(401, { code: "SESSION_EXPIRED" });
  const ended = await me(ask("/api/operator/me", { session: tokens(-1) }));
  expect(ended.status).toBe(401);
  expect(cookieOf(ended)).toContain("Max-Age=0");
});

test("서버에 연결할 수 없으면 로그인을 지우지 않고, 연결되면 다시 갱신한다", async () => {
  const session = tokens(-1);
  answer = () => Promise.reject(new TypeError("fetch failed"));
  const failed = await me(ask("/api/operator/me", { session }));
  expect(failed.status).toBe(502);
  expect(cookieOf(failed)).toBe("");

  answer = (path) => (path === "/auth/refresh" ? tokenAnswer("back") : json(200, {}));
  expect((await me(ask("/api/operator/me", { session }))).status).toBe(200);
});

test("비밀번호를 바꾸면 새 토큰을 쿠키에 담고, 로그아웃하면 서버에 연결하지 못해도 지운다", async () => {
  answer = () => tokenAnswer("changed");
  const session = tokens();
  const body = { currentPassword: "a", newPassword: "b" };
  const changed = await password(ask("/api/operator/password", { method: "POST", body, session }));
  expect(savedTokens(changed).refresh).toBe("refresh-changed");
  expect(JSON.stringify(await changed.json())).not.toContain("refresh-changed");

  answer = () => Promise.reject(new TypeError("fetch failed"));
  const left = await logout(ask("/api/operator/logout", { method: "POST", session }));
  expect(left.status).toBe(204);
  expect(calls.at(-1)?.body).toEqual({ refreshToken: session.refresh });
  expect(cookieOf(left)).toContain("Max-Age=0");
});

test("너무 큰 본문은 넘기지 않는다", async () => {
  const body = { name: "가".repeat(70_000) };
  const request = ask("/api/operator/schools", { method: "POST", body, session: tokens() });
  expect((await createSchool(request, at())).status).toBe(413);
  expect(calls).toEqual([]);
});

test("학생의 조회는 학교 코드와 접속한 주소를 함께 넘기고, 정해진 것만 넘긴다", async () => {
  let headers = new Headers();
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    calls.push({ url: url.replace(API, ""), method: "GET", body: undefined, token: null });
    headers = new Headers(init.headers);
    return json(404, { code: "SCHOOL_CODE_NOT_FOUND" });
  });
  const look = (path: string, query = "") =>
    student(
      new NextRequest(`https://uranus.test/api/student/${path}${query}`, {
        headers: {
          "x-school-code": "HANB2345",
          "x-forwarded-for": "203.0.113.7",
          cookie: "uranus-operator=secret",
        },
      }),
      { params: Promise.resolve({ path: path.split("/") }) },
    );
  const response = await look("timetable", "?grade=2&number=1&date=2027-03-08");
  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({ code: "SCHOOL_CODE_NOT_FOUND" });
  expect(calls.map(({ url }) => url)).toEqual([
    "/student/timetable?grade=2&number=1&date=2027-03-08",
  ]);
  expect(Object.fromEntries(headers)).toEqual({
    "x-school-code": "HANB2345",
    "x-forwarded-for": "203.0.113.7",
  });

  expect((await look("news")).status).toBe(404);
  expect((await look("school/../../operator")).status).toBe(404);
  expect(calls).toHaveLength(1);
});

const asTeacher = (path: string, session?: Tokens, method = "GET", body?: unknown) =>
  new NextRequest(`https://uranus.test/api/teacher/${path}`, {
    method,
    headers: {
      "x-uranus": "web",
      ...(session && {
        cookie: `${TEACHER.cookie}=${Buffer.from(JSON.stringify(session)).toString("base64url")}`,
      }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const MONTH = "Max-Age=2592000";

test("교사는 로그인 유지를 골랐을 때만 30일 동안 유지하고, 토큰을 갱신해도 그대로다", async () => {
  answer = () => tokenAnswer("teacher");
  const signIn = (keep?: boolean) =>
    teacherLogin(
      asTeacher("login", undefined, "POST", {
        schoolCode: "HANB2345",
        loginId: "lee",
        password: "p",
        keep,
      }),
    );
  expect(cookieOf(await signIn(true))).toContain(MONTH);
  expect(cookieOf(await signIn())).not.toContain("Max-Age");
  expect(calls[0]?.body).toEqual({ schoolCode: "HANB2345", loginId: "lee", password: "p" });

  answer = (path) => (path === "/auth/refresh" ? tokenAnswer("next") : json(200, []));
  const visit = (keep: boolean) => {
    const request = asTeacher("swaps", { ...tokens(-1), keep });
    return look(request, { params: Promise.resolve({ path: ["swaps"] }) });
  };
  expect(cookieOf(await visit(true))).toContain(MONTH);
  const session = cookieOf(await visit(false));
  expect(session).toContain(TEACHER.cookie);
  expect(session).not.toContain("Max-Age");
});

test("학교 코드가 비면 운영자로 로그인되지 않게 보내지 않는다", async () => {
  const body = { schoolCode: "", loginId: "operator", password: "p" };
  expect((await teacherLogin(asTeacher("login", undefined, "POST", body))).status).toBe(400);
  expect(calls).toEqual([]);
});

test("교사의 요청은 웹에서 쓰는 것만 넘긴다", async () => {
  answer = () => json(200, {});
  const session = tokens();
  const go = async (method: typeof look, path: string, name = "GET") => {
    const context = { params: Promise.resolve({ path: path.split("/") }) };
    return (await method(asTeacher(path, session, name), context)).status;
  };
  expect(await go(look, "timetable")).toBe(200);
  expect(await go(send, "swaps/w1/acceptance", "POST")).toBe(200);
  expect(await go(send, "admin/swaps/w1/approval", "POST")).toBe(200);
  expect(await go(send, "requests/makeup", "POST")).toBe(200);
  expect(await go(send, "admin/requests/r1/approval", "POST")).toBe(200);
  expect(await go(remove, "notices/n1", "DELETE")).toBe(200);
  expect(await go(look, "admin/api-keys")).toBe(200);
  expect(await go(send, "admin/api-key-requests/r1/approval", "POST")).toBe(200);
  expect(await go(remove, "admin/api-keys/k1/stop", "DELETE")).toBe(200);
  expect(calls.map(({ url }) => url)).toEqual([
    "/teacher/timetable",
    "/teacher/swaps/w1/acceptance",
    "/admin/swaps/w1/approval",
    "/teacher/requests/makeup",
    "/admin/requests/r1/approval",
    "/teacher/notices/n1",
    "/admin/api-keys",
    "/admin/api-key-requests/r1/approval",
    "/admin/api-keys/k1/stop",
  ]);
  for (const path of [
    "admin/accounts",
    "admin/terms",
    "admin/substitutions",
    "admin/makeups",
    "admin/closures",
    "news",
    "swaps/..",
  ]) {
    expect(await go(look, path)).toBe(404);
  }
  expect(calls).toHaveLength(9);
});
