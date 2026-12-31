import type { NextRequest } from "next/server";
import { login } from "@/server/gateway";
import { TEACHER } from "@/server/session";

/** 로그인 유지를 고르면 keep이 true이다. */
export const POST = (request: NextRequest) =>
  login(request, TEACHER, ["schoolCode", "loginId", "password"]);
