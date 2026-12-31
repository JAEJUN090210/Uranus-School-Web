"use client";

import { ActionButton, Badge } from "@seed-design/react";
import Link from "next/link";

// SEED 부품은 브라우저에서만 쓸 수 있어, 서버에서 그리는 화면에서 쓸 것을 감싼다.

/** 버튼 모양의 링크. */
export const LinkButton = (props: {
  href: string;
  variant: "brandSolid" | "neutralWeak";
  children: string;
}) => (
  <ActionButton asChild variant={props.variant} size="large">
    <Link href={props.href}>{props.children}</Link>
  </ActionButton>
);

export const ApprovalBadge = () => (
  <Badge.Root variant="weak" size="large" tone="informative">
    <Badge.Label>학교 승인 필요</Badge.Label>
  </Badge.Root>
);
