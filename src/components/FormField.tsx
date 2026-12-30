"use client";

import { Field, TextField } from "@seed-design/react";
import type { ComponentProps } from "react";

interface Props
  extends Omit<ComponentProps<typeof TextField.Input>, "value" | "onChange" | "size"> {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  description?: string;
  error?: string;
}

/** 이름표, 입력칸, 설명, 오류를 한 묶음으로 보여준다. */
export function FormField({ label, value, onValueChange, description, error, ...input }: Props) {
  return (
    <Field.Root invalid={!!error}>
      <Field.Header>
        <Field.Label>{label}</Field.Label>
      </Field.Header>
      <TextField.Root size="large" invalid={!!error} value={value} onValueChange={onValueChange}>
        <TextField.Input {...input} />
      </TextField.Root>
      {(error || description) && (
        <Field.Footer>
          {error ? (
            <Field.ErrorMessage>{error}</Field.ErrorMessage>
          ) : (
            <Field.Description>{description}</Field.Description>
          )}
        </Field.Footer>
      )}
    </Field.Root>
  );
}
