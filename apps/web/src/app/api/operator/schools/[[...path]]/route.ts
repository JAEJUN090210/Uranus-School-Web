import { forward, notFound, safePath } from "@uranus/shared/server/gateway";
import type { NextRequest } from "next/server";
import { OPERATOR } from "@/server/realms";

type Context = { params: Promise<{ path?: string[] }> };

/** 학교와 학교 관리자 계정. 운영자의 다른 주소는 넘기지 않는다. */
async function handle(request: NextRequest, { params }: Context) {
  const path = safePath("/operator/schools", (await params).path ?? [], request);
  return path ? forward(request, OPERATOR, path) : notFound();
}

export { handle as GET, handle as POST, handle as PUT };
