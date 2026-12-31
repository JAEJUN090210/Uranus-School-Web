import { logout } from "@uranus/shared/server/gateway";
import type { NextRequest } from "next/server";
import { OPERATOR } from "@/server/realms";

export const POST = (request: NextRequest) => logout(request, OPERATOR);
