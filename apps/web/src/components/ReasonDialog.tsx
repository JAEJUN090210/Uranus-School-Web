"use client";

import { ActionButton, Dialog, Portal, ResponsivePair } from "@seed-design/react";
import { FormField } from "@uranus/shared/components/FormField";
import { type FormEvent, useState } from "react";
import styles from "./ReasonDialog.module.css";

/** 이유를 물은 뒤에 하는 일. */
export function ReasonDialog(props: {
  title: string;
  text: string;
  confirm: string;
  error: string | undefined;
  pending: boolean;
  /** 이유를 꼭 적어야 하는지. */
  required?: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const [checked, setChecked] = useState(false);
  const missing = props.required && !reason.trim();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setChecked(true);
    if (!props.pending && !missing) props.onConfirm(reason.trim());
  };
  return (
    <Dialog.Root open onOpenChange={(open) => !open && !props.pending && props.onClose()}>
      <Portal>
        <Dialog.Positioner>
          <Dialog.Backdrop />
          <Dialog.Content asChild>
            <form className={styles.dialog} onSubmit={submit} noValidate>
              <Dialog.Header>
                <Dialog.Title>{props.title}</Dialog.Title>
                <Dialog.Description>{props.text}</Dialog.Description>
              </Dialog.Header>
              <Dialog.Body>
                <FormField
                  label="이유"
                  maxLength={200}
                  value={reason}
                  onValueChange={setReason}
                  description={props.required ? undefined : "쓰지 않아도 돼요."}
                  error={checked && missing ? "이유를 입력해 주세요." : props.error}
                />
              </Dialog.Body>
              <Dialog.Footer>
                <ResponsivePair gap="x2">
                  <ActionButton
                    type="button"
                    variant="neutralWeak"
                    size="medium"
                    disabled={props.pending}
                    onClick={props.onClose}
                  >
                    그만두기
                  </ActionButton>
                  <ActionButton
                    type="submit"
                    variant="neutralSolid"
                    size="medium"
                    loading={props.pending}
                  >
                    {props.confirm}
                  </ActionButton>
                </ResponsivePair>
              </Dialog.Footer>
            </form>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
