import { ActionButton, Dialog, Portal, ResponsivePair } from "@seed-design/react";
import { useState } from "react";
import type { Issued, School } from "./data";
import styles from "./Operator.module.css";

/** 임시 비밀번호를 한 번만 보여준다. 실수로 닫지 않게 바깥을 누르거나 Esc를 눌러도 닫히지 않는다. */
export function PasswordDialog(props: { school: School; issued: Issued; onClose: () => void }) {
  const { school } = props;
  const { account, temporaryPassword } = props.issued;
  const [copied, setCopied] = useState<boolean>();
  const copy = async () => {
    const lines = [
      `학교 코드: ${school.code}`,
      `아이디: ${account.loginId}`,
      `임시 비밀번호: ${temporaryPassword}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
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
              <Dialog.Title>{account.name} 님께 전해 주세요</Dialog.Title>
              <Dialog.Description>
                이 창을 닫으면 임시 비밀번호를 다시 볼 수 없어요. 처음 로그인할 때 새 비밀번호로
                바꿔요.
              </Dialog.Description>
            </Dialog.Header>
            <Dialog.Body>
              <dl className={`t5Regular ${styles.details}`}>
                <dt>학교 코드</dt>
                <dd>{school.code}</dd>
                <dt>아이디</dt>
                <dd>{account.loginId}</dd>
                <dt>임시 비밀번호</dt>
                <dd className={styles.password}>{temporaryPassword}</dd>
              </dl>
              {copied === false && (
                <p className="t4Regular" role="alert">
                  복사하지 못했어요. 비밀번호를 눌러 직접 복사해 주세요.
                </p>
              )}
            </Dialog.Body>
            <Dialog.Footer>
              <ResponsivePair gap="x2">
                <ActionButton variant="neutralWeak" size="medium" onClick={props.onClose}>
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
