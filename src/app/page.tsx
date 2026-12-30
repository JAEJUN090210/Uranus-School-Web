import { Suspense } from "react";
import { StudentApp } from "@/student/StudentApp";

/** 학교 코드를 입력하면 로그인 없이 우리 반 시간표와 공지를 본다. */
export default function Home() {
  return (
    <Suspense>
      <StudentApp />
    </Suspense>
  );
}
