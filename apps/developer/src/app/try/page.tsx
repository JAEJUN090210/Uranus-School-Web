import type { Metadata } from "next";
import { Suspense } from "react";
import { publicApiUrl } from "@/server/config";
import { TryOut } from "@/try/TryOut";

export const metadata: Metadata = { title: "시험해 보기" };

export default function TryPage() {
  return (
    <Suspense>
      <TryOut base={publicApiUrl()} />
    </Suspense>
  );
}
