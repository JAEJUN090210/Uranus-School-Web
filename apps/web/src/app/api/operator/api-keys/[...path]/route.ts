import { forward, notFound, safePath } from "@uranus/shared/server/gateway";
import type { NextRequest } from "next/server";
import { OPERATOR } from "@/server/realms";

type Context = { params: Promise<{ path: string[] }> };

/** 외부 개발자가 만든 API 키의 중지. */
async function handle(request: NextRequest, { params }: Context) {
  const path = safePath("/operator/api-keys", (await params).path, request);
  return path ? forward(request, OPERATOR, path) : notFound();
}

export { handle as DELETE, handle as POST };
