import type { NextRequest } from "next/server";
import { forward } from "@/server/gateway";
import { TEACHER } from "@/server/session";

export const GET = (request: NextRequest) => forward(request, TEACHER, "/auth/me");
