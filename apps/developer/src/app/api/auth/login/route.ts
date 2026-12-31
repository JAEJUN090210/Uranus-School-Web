import { startLogin } from "@/server/github";

export const dynamic = "force-dynamic";

/** GitHub의 로그인 화면으로 보낸다. */
export const GET = () => startLogin();
