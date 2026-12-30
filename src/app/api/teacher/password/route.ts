import type { NextRequest } from "next/server";
import { forward } from "@/server/gateway";
import { TEACHER } from "@/server/session";

/** 비밀번호를 바꾸면 다른 로그인은 모두 끊기고 새 토큰을 받는다. */
export const POST = (request: NextRequest) =>
  forward(request, TEACHER, "/auth/password", { answersTokens: true });
