"use client";

import { Account } from "@uranus/shared/components/Account";
import { useSearchParams } from "next/navigation";
import { navigate } from "@/shared/navigate";
import { ApiKeys } from "./ApiKeys";
import { useDirectory } from "./data";
import { usePendingKeys } from "./keyRequests";
import { Login } from "./Login";
import { MyTimetable } from "./MyTimetable";
import { type Me, MeContext, useIsAdmin } from "./me";
import { NoticeScreen } from "./NoticeScreen";
import { Requests } from "./RequestList";
import { useUnreadNotices } from "./readNotices";
import { useAwaiting } from "./requests";
import { SchoolTimetable } from "./SchoolTimetable";
import { type Menu, Shell } from "./Shell";
import { UnsavedGuard } from "./UnsavedGuard";

/** 교사와 학교 관리자의 화면. 시간표와 공지를 보고, 공지를 쓰고, 교체와 대강, 보강을 신청한다. */
export const TeacherApp = () => (
  <Account<Me> base="/teacher" login={(props) => <Login {...props} />}>
    {(me, leave) => (
      <MeContext value={me}>
        <UnsavedGuard>
          <Teacher onLogout={leave} />
        </UnsavedGuard>
      </MeContext>
    )}
  </Account>
);

function Teacher({ onLogout }: { onLogout: () => void }) {
  const admin = useIsAdmin();
  const teacherId = useDirectory().data?.teacherId;
  const teaching = !admin || !!teacherId;
  // 수업을 맡지 않은 관리자는 자신의 시간표가 없다.
  const menus: Menu[] = [
    ...(teaching ? (["mine"] as const) : []),
    "school",
    "swap",
    "notice",
    ...(admin ? (["api"] as const) : []),
  ];
  const asked = useSearchParams().get("menu");
  const menu = menus.find((item) => item === asked) ?? (admin ? "school" : "mine");
  return (
    <Shell
      menus={menus}
      current={menu}
      counts={{
        swap: [useAwaiting(), "답할 요청"],
        notice: [useUnreadNotices(), "읽지 않은 공지"],
        api: [usePendingKeys(), "승인할 신청"],
      }}
      onOpen={(next) => navigate("/teacher", { menu: next })}
      onLogout={onLogout}
    >
      {menu === "mine" && <MyTimetable />}
      {menu === "school" && <SchoolTimetable />}
      {menu === "swap" && <Requests />}
      {menu === "notice" && <NoticeScreen />}
      {menu === "api" && <ApiKeys />}
    </Shell>
  );
}
