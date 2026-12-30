import type { NextRequest } from "next/server";
import { login } from "@/server/gateway";
import { OPERATOR } from "@/server/session";

/** 학교 코드 없이 로그인하면 서버가 운영자로 처리한다. */
export const POST = (request: NextRequest) => login(request, OPERATOR, ["loginId", "password"]);
