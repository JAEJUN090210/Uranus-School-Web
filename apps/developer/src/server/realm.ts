import type { Realm } from "@uranus/shared/server/session";

/** GitHub으로 로그인한 개발자. */
export const DEVELOPER: Realm = {
  cookie: "uranus-developer",
  path: "/api/developer",
  auth: "/developer/auth",
  maxAge: 30 * 24 * 60 * 60,
};
