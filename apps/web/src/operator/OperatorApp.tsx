"use client";

import { Account } from "@uranus/shared/components/Account";
import type { Me } from "./data";
import { Login } from "./Login";
import { Schools } from "./Schools";

/** 서비스 운영자의 화면. 학교를 등록하고 학교 관리자 계정을 발급한다. */
export const OperatorApp = () => (
  <Account<Me> base="/operator" login={(props) => <Login {...props} />}>
    {(me, leave) => <Schools me={me} onLogout={leave} />}
  </Account>
);
