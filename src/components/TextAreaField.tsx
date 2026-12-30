"use client";

import { Field, TextField } from "@seed-design/react";

/** 여러 줄을 쓰는 입력칸. 쓴 글자 수를 함께 보여준다. */
export function TextAreaField(props: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  maxLength: number;
  error?: string;
}) {
  const { label, value, maxLength, error } = props;
  return (
    <Field.Root invalid={!!error}>
      <Field.Header>
        <Field.Label>{label}</Field.Label>
      </Field.Header>
      <TextField.Root
        size="large"
        invalid={!!error}
        value={value}
        onValueChange={props.onValueChange}
      >
        <TextField.Textarea style={{ height: 200 }} maxLength={maxLength} autoresize={false} />
      </TextField.Root>
      <Field.Footer>
        {error ? (
          <Field.ErrorMessage>{error}</Field.ErrorMessage>
        ) : (
          <Field.Description>
            {value.length.toLocaleString("ko-KR")} / {maxLength.toLocaleString("ko-KR")}자
          </Field.Description>
        )}
      </Field.Footer>
    </Field.Root>
  );
}
