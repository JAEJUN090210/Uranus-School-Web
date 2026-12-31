import { logout } from "@uranus/shared/server/gateway";
import type { NextRequest } from "next/server";
import { TEACHER } from "@/server/realms";

export const POST = (request: NextRequest) => logout(request, TEACHER);
