"use client";

import { ActionButton, AlertDialog, Portal, ResponsivePair } from "@seed-design/react";
import type { ReactNode } from "react";

interface Props {
  title: string;
  children: ReactNode;
  confirm: string;
  cancel: string;
  /** 지우거나 되돌릴 수 없는 일이면 critical(기본), 아니면 neutral. */
  tone?: "critical" | "neutral";
  pending?: boolean;
  /** 글이 길 때 넓히는 너비(px). */
  width?: number;
  /** 없으면 확인 버튼을 숨긴다. */
  onConfirm?: () => void;
  onCancel: () => void;
}

/** 되돌릴 수 없는 일을 하기 전에 묻는다. */
export function ConfirmDialog(props: Props) {
  return (
    <AlertDialog.Root open onOpenChange={(open) => !open && !props.pending && props.onCancel()}>
      <Portal>
        <AlertDialog.Positioner>
          <AlertDialog.Backdrop />
          <AlertDialog.Content style={props.width ? { maxWidth: props.width } : undefined}>
            <AlertDialog.Header>
              <AlertDialog.Title>{props.title}</AlertDialog.Title>
              <AlertDialog.Description asChild>
                <div>{props.children}</div>
              </AlertDialog.Description>
            </AlertDialog.Header>
            <AlertDialog.Footer>
              <ResponsivePair gap="x2">
                <ActionButton
                  variant="neutralWeak"
                  size="medium"
                  disabled={props.pending}
                  onClick={props.onCancel}
                >
                  {props.cancel}
                </ActionButton>
                {props.onConfirm && (
                  <ActionButton
                    variant={props.tone === "neutral" ? "neutralSolid" : "criticalSolid"}
                    size="medium"
                    loading={props.pending}
                    onClick={props.onConfirm}
                  >
                    {props.confirm}
                  </ActionButton>
                )}
              </ResponsivePair>
            </AlertDialog.Footer>
          </AlertDialog.Content>
        </AlertDialog.Positioner>
      </Portal>
    </AlertDialog.Root>
  );
}
