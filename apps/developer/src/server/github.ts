import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { apiUrl } from "@uranus/shared/server/config";
import { toTokens, writeTokens } from "@uranus/shared/server/session";
import { type NextRequest, NextResponse } from "next/server";
import { siteUrl } from "./config";
import { DEVELOPER } from "./realm";

/** 로그인을 마치지 못한 이유. 내 키 화면이 주소에서 읽어 알려준다. */
type Failure = "cancelled" | "failed" | "unavailable";

const COOKIE = "uranus-developer-login";
const COOKIE_PATH = "/api/auth";
const MINUTES = 10;

const random = () => randomBytes(32).toString("base64url");
const callbackUrl = () => siteUrl("/api/auth/callback");

/**
 * GitHub에서 돌아올 때 우리가 시작한 로그인인지 확인할 값을 쿠키에 담아 보낸다.
 * 다른 사이트에서 돌아오는 것이므로 이 쿠키만 SameSite가 Lax이다.
 */
export async function startLogin(): Promise<NextResponse> {
  let clientId: string;
  try {
    const answer = await fetch(apiUrl("/developer/auth/github"), { cache: "no-store" });
    if (!answer.ok) return fail("unavailable");
    ({ clientId } = await answer.json());
  } catch {
    return fail("unavailable");
  }
  const state = random();
  const verifier = random();
  const url = new URL("https://github.com/login/oauth/authorize");
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: callbackUrl(),
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();
  const response = NextResponse.redirect(url);
  response.cookies.set({
    ...cookie(`${state}.${verifier}`),
    maxAge: MINUTES * 60,
  });
  return response;
}

export async function finishLogin(request: NextRequest): Promise<NextResponse> {
  const query = request.nextUrl.searchParams;
  const [state = "", verifier = ""] = (request.cookies.get(COOKIE)?.value ?? "").split(".");
  if (!verifier || !same(state, query.get("state") ?? "")) return fail("failed");
  const code = query.get("code");
  if (!code) return fail(query.get("error") === "access_denied" ? "cancelled" : "failed");
  let answer: Response;
  try {
    answer = await fetch(apiUrl("/developer/auth/github"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code, redirectUri: callbackUrl(), codeVerifier: verifier }),
      cache: "no-store",
    });
  } catch {
    return fail("unavailable");
  }
  if (!answer.ok) return fail(answer.status >= 500 ? "unavailable" : "failed");
  const response = NextResponse.redirect(siteUrl("/keys"));
  writeTokens(response, DEVELOPER, { ...toTokens(await answer.json()), keep: true });
  response.cookies.set({ ...cookie(""), maxAge: 0 });
  return response;
}

const cookie = (value: string) =>
  ({
    name: COOKIE,
    value,
    path: COOKIE_PATH,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  }) as const;

function fail(reason: Failure) {
  const response = NextResponse.redirect(siteUrl(`/keys?login=${reason}`));
  response.cookies.set({ ...cookie(""), maxAge: 0 });
  return response;
}

function same(a: string, b: string) {
  const [left, right] = [Buffer.from(a), Buffer.from(b)];
  return left.length === right.length && timingSafeEqual(left, right);
}
