import { forward, notFound, safePath } from "@uranus/shared/server/gateway";
import type { NextRequest } from "next/server";
import { OPERATOR } from "@/server/realms";

type Context = { params: Promise<{ path?: string[] }> };

/** 외부 개발자의 목록과 제한. */
async function handle(request: NextRequest, { params }: Context) {
  const path = safePath("/operator/developers", (await params).path ?? [], request);
  return path ? forward(request, OPERATOR, path) : notFound();
}

export { handle as DELETE, handle as GET, handle as POST };
