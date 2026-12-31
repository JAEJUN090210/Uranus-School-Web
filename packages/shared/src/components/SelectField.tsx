"use client";

import { IconCheckmarkFill, IconChevronDownFill } from "@karrotmarket/react-monochrome-icon";
import { Field, Portal, Select } from "@seed-design/react";

export interface Option {
  value: string;
  label: string;
  disabled?: boolean;
}

interface PickerProps {
  value: string;
  options: Option[];
  onValueChange: (value: string) => void;
  size?: "medium" | "large";
  "aria-label"?: string;
}

/** 여러 개 중 하나를 고르는 목록. */
export function Picker({ value, options, onValueChange, size, ...label }: PickerProps) {
  return (
    <Select.Root
      size={size ?? "large"}
      value={[value]}
      onValueChange={([next]) => next !== undefined && onValueChange(next)}
    >
      <Select.Trigger {...label}>
        <Select.Value />
        <Select.SuffixIcon svg={<IconChevronDownFill />} />
      </Select.Trigger>
      <Portal>
        <Select.Positioner>
          <Select.Content>
            <Select.ScrollArea>
              <Select.Group>
                {options.map((option) => (
                  <Select.Item
                    key={option.value}
                    value={option.value}
                    label={option.label}
                    disabled={option.disabled}
                  >
                    <Select.ItemBody>
                      <Select.ItemLabel>{option.label}</Select.ItemLabel>
                    </Select.ItemBody>
                    <Select.ItemIndicator selected={<IconCheckmarkFill />} />
                  </Select.Item>
                ))}
              </Select.Group>
            </Select.ScrollArea>
          </Select.Content>
        </Select.Positioner>
      </Portal>
    </Select.Root>
  );
}

export function SelectField({ label, ...picker }: PickerProps & { label: string }) {
  return (
    <Field.Root>
      <Field.Header>
        <Field.Label>{label}</Field.Label>
      </Field.Header>
      <Picker {...picker} aria-label={label} />
    </Field.Root>
  );
}
