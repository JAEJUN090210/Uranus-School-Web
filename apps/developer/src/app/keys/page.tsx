import type { Metadata } from "next";
import { Suspense } from "react";
import { Keys } from "@/keys/Keys";

export const metadata: Metadata = { title: "내 키" };

export default function KeysPage() {
  return (
    <Suspense>
      <Keys />
    </Suspense>
  );
}
