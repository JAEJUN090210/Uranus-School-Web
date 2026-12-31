"use client";

import { IconExclamationmarkCircleFill } from "@karrotmarket/react-monochrome-icon";
import { Callout, PrefixIcon } from "@seed-design/react";

/** 화면 읽기 프로그램도 바로 읽어 주는 안내. 줄바꿈은 그대로 보여준다. */
export function Notice({ tone, children }: { tone: "critical" | "warning"; children: string }) {
  return (
    <div role="alert" style={{ whiteSpace: "pre-line" }}>
      <Callout.Root tone={tone}>
        <PrefixIcon svg={<IconExclamationmarkCircleFill />} />
        <Callout.Content>
          <Callout.Description>{children}</Callout.Description>
        </Callout.Content>
      </Callout.Root>
    </div>
  );
}
