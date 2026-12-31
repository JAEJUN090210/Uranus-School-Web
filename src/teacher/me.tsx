import { createContext, useContext } from "react";

export interface Me {
  id: string;
  loginId: string;
  name: string;
  role: "SCHOOL_ADMIN" | "TEACHER";
  mustChangePassword: boolean;
  school: { id: string; name: string; code: string };
}

/** 로그인한 교사나 학교 관리자. */
export const MeContext = createContext<Me | null>(null);

export function useMe(): Me {
  const me = useContext(MeContext);
  if (!me) throw new Error("로그인한 화면에서만 쓸 수 있습니다.");
  return me;
}

export const useIsAdmin = () => useMe().role === "SCHOOL_ADMIN";
