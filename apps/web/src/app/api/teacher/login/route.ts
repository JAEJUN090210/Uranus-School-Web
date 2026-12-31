import { login } from "@uranus/shared/server/gateway";
import type { NextRequest } from "next/server";
import { TEACHER } from "@/server/realms";

/** 로그인 유지를 고르면 keep이 true이다. */
export const POST = (request: NextRequest) =>
  login(request, TEACHER, ["schoolCode", "loginId", "password"]);
