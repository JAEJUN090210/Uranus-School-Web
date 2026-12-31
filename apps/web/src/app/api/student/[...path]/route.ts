import type { NextRequest } from "next/server";
import { askAsStudent } from "@/server/student";

type Context = { params: Promise<{ path: string[] }> };

export const GET = async (request: NextRequest, { params }: Context) =>
  askAsStudent(request, (await params).path.join("/"));
