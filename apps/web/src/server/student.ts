import "server-only";
import { apiUrl } from "@uranus/shared/server/config";
import { addressOf, notFound, relay, unavailable } from "@uranus/shared/server/gateway";
import type { NextRequest, NextResponse } from "next/server";

/** 학생이 볼 수 있는 것. 로그인 없이 학교 코드만 있으면 된다. */
const STUDENT_PATHS = new Set(["school", "timetable", "notices"]);

/**
 * 학생의 조회를 서버에 넘긴다. 서버가 틀린 학교 코드를 사람마다 따로 세도록 접속한 주소도 넘긴다.
 */
export async function askAsStudent(request: NextRequest, path: string): Promise<NextResponse> {
  if (!STUDENT_PATHS.has(path)) return notFound();
  try {
    return await relay(
      await fetch(apiUrl(`/student/${path}${request.nextUrl.search}`), {
        headers: {
          "x-school-code": request.headers.get("x-school-code") ?? "",
          ...addressOf(request),
        },
        cache: "no-store",
      }),
    );
  } catch {
    return unavailable();
  }
}
