import type { NextRequest } from "next/server";
import { logout } from "@/server/gateway";
import { TEACHER } from "@/server/session";

export const POST = (request: NextRequest) => logout(request, TEACHER);
