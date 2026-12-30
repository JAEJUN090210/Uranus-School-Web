import type { Metadata } from "next";
import { Suspense } from "react";
import { OperatorApp } from "@/operator/OperatorApp";

export const metadata: Metadata = { title: "운영자", robots: { index: false } };

export default function OperatorPage() {
  return (
    <Suspense>
      <OperatorApp />
    </Suspense>
  );
}
