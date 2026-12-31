export { proxy } from "@uranus/shared/server/proxy";

// Next.js가 빌드할 때 읽으므로 앱마다 그대로 적어야 한다.
export const config = {
  matcher: [{ source: "/((?!api/|_next/static|_next/image|favicon.ico|icon).*)" }],
};
