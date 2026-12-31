import type { Realm } from "@uranus/shared/server/session";

export const OPERATOR: Realm = { cookie: "uranus-operator", path: "/api/operator" };

/** 교사와 학교 관리자. */
export const TEACHER: Realm = {
  cookie: "uranus-teacher",
  path: "/api/teacher",
  maxAge: 30 * 24 * 60 * 60,
};
