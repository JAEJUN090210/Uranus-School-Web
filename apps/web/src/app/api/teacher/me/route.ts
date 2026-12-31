import { forward } from "@uranus/shared/server/gateway";
import type { NextRequest } from "next/server";
import { TEACHER } from "@/server/realms";

export const GET = (request: NextRequest) => forward(request, TEACHER, "/auth/me");
