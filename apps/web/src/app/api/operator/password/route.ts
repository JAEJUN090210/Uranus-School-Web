import { forward } from "@uranus/shared/server/gateway";
import type { NextRequest } from "next/server";
import { OPERATOR } from "@/server/realms";

/** 비밀번호를 바꾸면 다른 로그인은 모두 끊기고 새 토큰을 받는다. */
export const POST = (request: NextRequest) =>
  forward(request, OPERATOR, "/auth/password", { answersTokens: true });
