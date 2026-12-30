"use client";

import { IconCheckmarkFatFill } from "@karrotmarket/react-monochrome-icon";
import { Checkbox } from "@seed-design/react";

export function CheckField(props: {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <Checkbox.Root
      size="medium"
      tone="neutral"
      checked={props.checked}
      onCheckedChange={props.onCheckedChange}
    >
      <Checkbox.Control>
        <Checkbox.Indicator checked={<IconCheckmarkFatFill />} />
      </Checkbox.Control>
      <Checkbox.HiddenInput />
      <Checkbox.Label>{props.label}</Checkbox.Label>
    </Checkbox.Root>
  );
}
