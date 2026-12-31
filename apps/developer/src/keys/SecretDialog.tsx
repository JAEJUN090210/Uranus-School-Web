import { ActionButton, Dialog, Portal, ResponsivePair } from "@seed-design/react";
import { useState } from "react";
import type { Issued } from "@/portal/data";
import styles from "./Keys.module.css";

/** 키를 한 번만 보여준다. 실수로 닫지 않게 바깥을 누르거나 Esc를 눌러도 닫히지 않는다. */
export function SecretDialog({ issued, onClose }: { issued: Issued; onClose: () => void }) {
  const [copied, setCopied] = useState<boolean>();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(issued.secret);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <Dialog.Root open closeOnEscape={false} closeOnInteractOutside={false}>
      <Portal>
        <Dialog.Positioner>
          <Dialog.Backdrop />
          <Dialog.Content className={styles.dialog}>
            <Dialog.Header>
              <Dialog.Title>API 키를 보관해 주세요</Dialog.Title>
              <Dialog.Description>
                이 창을 닫으면 키를 다시 볼 수 없어요.
                <br />
                코드 저장소에 올리지 말고 서버의 환경 변수에 넣어 주세요.
              </Dialog.Description>
            </Dialog.Header>
            <Dialog.Body>
              <p className={styles.secret}>{issued.secret}</p>
              {copied === false && (
                <p className="t4Regular" role="alert">
                  복사하지 못했어요. 키를 눌러 직접 복사해 주세요.
                </p>
              )}
            </Dialog.Body>
            <Dialog.Footer>
              <ResponsivePair gap="x2">
                <ActionButton variant="neutralWeak" size="medium" onClick={onClose}>
                  닫기
                </ActionButton>
                <ActionButton variant="neutralSolid" size="medium" onClick={copy}>
                  {copied ? "복사했어요" : "복사하기"}
                </ActionButton>
              </ResponsivePair>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
