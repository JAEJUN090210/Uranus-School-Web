import { forward, notFound, safePath } from "@uranus/shared/server/gateway";
import type { NextRequest } from "next/server";
import { DEVELOPER } from "@/server/realm";

type Context = { params: Promise<{ path: string[] }> };

/** 포털에서 쓰는 것만 넘긴다. 토큰을 주는 /auth는 넘기지 않는다. */
const ALLOWED = /^(me|keys(\/[^/]+(\/(secret|request|usage))?)?)$/;

async function handle(request: NextRequest, { params }: Context) {
  const parts = (await params).path;
  const path = ALLOWED.test(parts.join("/")) ? safePath("/developer", parts, request) : undefined;
  return path ? forward(request, DEVELOPER, path) : notFound();
}

export { handle as DELETE, handle as GET, handle as POST };
