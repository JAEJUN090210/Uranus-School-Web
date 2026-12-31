import type { NextRequest } from "next/server";
import { finishLogin } from "@/server/github";

/** GitHub에서 로그인하고 돌아오는 주소. */
export const GET = (request: NextRequest) => finishLogin(request);
