"use client";

import { ProgressCircle } from "@seed-design/react";

export const Loading = () => (
  <div className="center" role="status" aria-label="불러오는 중">
    <ProgressCircle.Root size="40" tone="neutral">
      <ProgressCircle.Track />
      <ProgressCircle.Range />
    </ProgressCircle.Root>
  </div>
);
