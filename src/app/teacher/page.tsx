import type { Metadata } from "next";
import { Suspense } from "react";
import { TeacherApp } from "@/teacher/TeacherApp";

export const metadata: Metadata = { title: "교사", robots: { index: false } };

export default function TeacherPage() {
  return (
    <Suspense>
      <TeacherApp />
    </Suspense>
  );
}
