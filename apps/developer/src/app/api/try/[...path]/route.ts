import { openApiUrl } from "@uranus/shared/server/config";
import {
  addressOf,
  fromOurPage,
  notFound,
  problem,
  relay,
  safePath,
  unavailable,
} from "@uranus/shared/server/gateway";
import type { NextRequest } from "next/server";

type Context = { params: Promise<{ path: string[] }> };

/** 시험해 보기에서 적은 키로 API를 부르고 답을 그대로 돌려준다. 키는 기록하거나 저장하지 않는다. */
export async function GET(request: NextRequest, { params }: Context) {
  if (!fromOurPage(request)) return problem(403, "FORBIDDEN");
  const path = safePath("", (await params).path, request);
  if (!path) return notFound();
  try {
    return await relay(
      await fetch(openApiUrl(path), {
        headers: {
          authorization: `Bearer ${request.headers.get("x-api-key") ?? ""}`,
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
