import { forward, notFound, safePath } from "@uranus/shared/server/gateway";
import type { NextRequest } from "next/server";
import { TEACHER } from "@/server/realms";

type Context = { params: Promise<{ path: string[] }> };

/** 웹에서 쓰는 것만 넘긴다. 관리자의 편성, 설정과 대강·보강·수업 삭제를 직접 넣는 것은 PC 앱에서만 한다. */
const OWN =
  /^(timetable|directory|substitutions|makeups|(swaps|requests)(\/.+)?|notices(\/[^/]+)?)$/;
const ADMIN =
  /^admin\/((swaps|requests)(\/.+)?|notices\/[^/]+\/pin|api-keys(\/[^/]+\/stop)?|api-key-requests\/[^/]+\/(approval|rejection))$/;

/** 교사의 주소는 /teacher 아래에, 관리자의 주소는 /admin 아래에 있다. 권한은 서버가 확인한다. */
async function handle(request: NextRequest, { params }: Context) {
  const parts = (await params).path;
  const name = parts.join("/");
  const prefix = OWN.test(name) ? "/teacher" : ADMIN.test(name) ? "" : undefined;
  const path = prefix === undefined ? undefined : safePath(prefix, parts, request);
  return path ? forward(request, TEACHER, path) : notFound();
}

export { handle as DELETE, handle as GET, handle as POST, handle as PUT };
