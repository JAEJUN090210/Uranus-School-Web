import "server-only";
import { type NextRequest, NextResponse } from "next/server";
import { apiUrl } from "./config";
import {
  isFresh,
  type Realm,
  readTokens,
  refreshTokens,
  type Tokens,
  toTokens,
  writeTokens,
} from "./session";

const MAX_BODY = 64 * 1024;

const problem = (status: number, code: string) => NextResponse.json({ code }, { status });

/**
 * 다른 사이트가 로그인한 사람의 쿠키를 이용해 요청하지 못하게 한다. 다른 사이트의 화면은 이 헤더를 붙일 수 없다.
 * 쿠키의 SameSite=Strict와 함께 두 번 막는다.
 */
const fromOurPage = (request: NextRequest) => request.headers.get("x-uranus") === "web";

/** 본문이 없으면 undefined, 너무 크면 null이다. */
async function readBody(request: NextRequest): Promise<string | undefined | null> {
  if (request.method === "GET") return undefined;
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return null;
  const body = await request.text();
  return body.length > MAX_BODY ? null : body || undefined;
}

const call = (path: string, method: string, body: string | undefined, access?: string) =>
  fetch(apiUrl(path), {
    method,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...(access ? { authorization: `Bearer ${access}` } : {}),
    },
    body,
    cache: "no-store",
  });

/** 서버의 답을 그대로 넘긴다. */
async function relay(response: Response): Promise<NextResponse> {
  const body = await response.text();
  return new NextResponse(body || null, {
    status: response.status,
    headers: {
      "cache-control": "no-store",
      ...(body ? { "content-type": "application/json; charset=utf-8" } : {}),
    },
  });
}

/** 토큰은 쿠키에만 담고 브라우저에는 비밀번호를 바꿔야 하는지만 알려준다. */
async function keepTokens(
  response: Response,
  realm: Realm,
  keep: boolean | undefined,
): Promise<NextResponse> {
  if (!response.ok) return relay(response);
  const body = await response.json();
  const result = NextResponse.json({ mustChangePassword: body.mustChangePassword });
  writeTokens(result, realm, { ...toTokens(body), keep });
  return result;
}

const unavailable = () => problem(502, "SERVER_UNAVAILABLE");

/** 로그인해서 토큰을 쿠키에 담는다. fields에 적은 입력만 서버에 보낸다. keep이 true이면 로그인을 유지한다. */
export async function login(request: NextRequest, realm: Realm, fields: string[]) {
  if (!fromOurPage(request)) return problem(403, "FORBIDDEN");
  let input: Record<string, unknown>;
  try {
    input = JSON.parse((await readBody(request)) ?? "{}");
  } catch {
    return problem(400, "INVALID_REQUEST");
  }
  const values = fields.map((field) => [field, String(input[field] ?? "")] as const);
  // 학교 코드가 비면 서버가 운영자의 로그인으로 처리하므로 빈 것은 보내지 않는다.
  if (values.some(([, value]) => !value)) return problem(400, "INVALID_REQUEST");
  const body = JSON.stringify(Object.fromEntries(values));
  try {
    return await keepTokens(await call("/auth/login", "POST", body), realm, input.keep === true);
  } catch {
    return unavailable();
  }
}

/** 서버에 연결하지 못해도 이 브라우저에서는 로그아웃한다. */
export async function logout(request: NextRequest, realm: Realm) {
  if (!fromOurPage(request)) return problem(403, "FORBIDDEN");
  const tokens = readTokens(request, realm);
  if (tokens) {
    await call("/auth/logout", "POST", JSON.stringify({ refreshToken: tokens.refresh })).catch(
      () => {},
    );
  }
  const response = new NextResponse(null, { status: 204 });
  writeTokens(response, realm, undefined);
  return response;
}

/**
 * 로그인한 사람의 요청을 서버에 넘긴다. 액세스 토큰이 끝났으면 갱신해서 보내고 새 토큰을 쿠키에 담는다.
 * answersTokens이면 서버의 답이 새 토큰이므로 쿠키에 담는다.
 */
export async function forward(
  request: NextRequest,
  realm: Realm,
  path: string,
  options: { answersTokens?: boolean } = {},
): Promise<NextResponse> {
  if (request.method !== "GET" && !fromOurPage(request)) return problem(403, "FORBIDDEN");
  const body = await readBody(request);
  if (body === null) return problem(413, "INVALID_REQUEST");
  let tokens = readTokens(request, realm);
  if (!tokens) return expired(realm);
  try {
    let renewed: Tokens | undefined;
    const renew = async () => {
      const { refresh, keep } = tokens as Tokens;
      const next = await refreshTokens(refresh);
      renewed = next && { ...next, keep };
      tokens = renewed;
      return renewed;
    };
    if (!isFresh(tokens) && !(await renew())) return expired(realm);
    let answer = await call(path, request.method, body, tokens.access);
    // 웹 서버의 시계가 틀렸거나 서명 키가 바뀌었으면 남은 시간과 상관없이 거절될 수 있다.
    if (answer.status === 401 && !renewed) {
      if (!(await renew())) return expired(realm);
      answer = await call(path, request.method, body, tokens.access);
    }
    if (options.answersTokens && answer.ok) return keepTokens(answer, realm, tokens.keep);
    const response = await relay(answer);
    if (renewed) writeTokens(response, realm, renewed);
    return response;
  } catch {
    return unavailable();
  }
}

function expired(realm: Realm) {
  const response = problem(401, "SESSION_EXPIRED");
  writeTokens(response, realm, undefined);
  return response;
}

/** 학생이 볼 수 있는 것. 로그인 없이 학교 코드만 있으면 된다. */
const STUDENT_PATHS = new Set(["school", "timetable", "notices"]);

/**
 * 학생의 조회를 서버에 넘긴다. 서버가 틀린 학교 코드를 사람마다 따로 세도록 접속한 주소도 넘긴다.
 * 주소는 앞에 있는 프록시가 적고, 프록시가 없으면 Next.js가 적는다.
 */
export async function askAsStudent(request: NextRequest, path: string): Promise<NextResponse> {
  if (!STUDENT_PATHS.has(path)) return notFound();
  const address = request.headers.get("x-forwarded-for");
  try {
    return await relay(
      await fetch(apiUrl(`/student/${path}${request.nextUrl.search}`), {
        headers: {
          "x-school-code": request.headers.get("x-school-code") ?? "",
          ...(address ? { "x-forwarded-for": address } : {}),
        },
        cache: "no-store",
      }),
    );
  } catch {
    return unavailable();
  }
}

/** 주소의 조각을 서버의 주소로 바꾼다. 허용한 범위 밖으로 나가는 조각이 있으면 undefined이다. */
export function safePath(prefix: string, parts: string[], request: NextRequest) {
  if (!parts.every((part) => /^[A-Za-z0-9-]+$/.test(part))) return undefined;
  return `${[prefix, ...parts].join("/")}${request.nextUrl.search}`;
}

export const notFound = () => problem(404, "NOT_FOUND");
