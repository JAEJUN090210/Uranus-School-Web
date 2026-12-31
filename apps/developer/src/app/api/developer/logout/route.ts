import { logout } from "@uranus/shared/server/gateway";
import type { NextRequest } from "next/server";
import { DEVELOPER } from "@/server/realm";

export const POST = (request: NextRequest) => logout(request, DEVELOPER);
