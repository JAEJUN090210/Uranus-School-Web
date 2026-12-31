"use client";

import { Badge } from "@seed-design/react";
import type { ApiKey } from "@uranus/shared/apiKeys";

/** 쓸 수 없으면 그 이유부터, 아니면 승인할 신청이 있는지 보여준다. */
export function ApiKeyStatus(props: {
  apiKey: ApiKey;
  /** 운영자가 제한한 개발자의 키인지. 운영자만 안다. */
  blocked?: boolean;
}) {
  const { operatorStop, schoolStop, request, permissions } = props.apiKey;
  const [label, tone] =
    props.blocked || operatorStop
      ? (["운영자가 중지", "critical"] as const)
      : schoolStop
        ? (["학교가 중지", "critical"] as const)
        : request?.status === "PENDING"
          ? (["승인 대기", "informative"] as const)
          : request?.status === "REJECTED" && permissions.length === 0
            ? (["거절됨", "neutral"] as const)
            : (["사용 중", "positive"] as const);
  return (
    <Badge.Root variant="weak" size="large" tone={tone}>
      <Badge.Label>{label}</Badge.Label>
    </Badge.Root>
  );
}
