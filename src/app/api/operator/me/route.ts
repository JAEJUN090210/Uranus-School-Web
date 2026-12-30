import type { NextRequest } from "next/server";
import { forward } from "@/server/gateway";
import { OPERATOR } from "@/server/session";

export const GET = (request: NextRequest) => forward(request, OPERATOR, "/auth/me");
