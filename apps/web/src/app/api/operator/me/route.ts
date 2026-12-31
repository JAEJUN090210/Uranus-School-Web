import { forward } from "@uranus/shared/server/gateway";
import type { NextRequest } from "next/server";
import { OPERATOR } from "@/server/realms";

export const GET = (request: NextRequest) => forward(request, OPERATOR, "/auth/me");
