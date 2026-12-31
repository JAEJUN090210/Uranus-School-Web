import { ActionButton, Dialog, Portal } from "@seed-design/react";
import { useMutation } from "@tanstack/react-query";
import { Notice } from "@uranus/shared/components/Notice";
import { messageOf, request, type School } from "./api";
import styles from "./ChangeDialog.module.css";
import type { Group } from "./choices";
import { className, type Profile } from "./profile";

/** 학교, 반, 이동수업 과목 중 바꿀 것을 고른다. */
export function ChangeDialog(props: {
  profile: Profile;
  /** 지금 보고 있는 주의 이동수업. */
  groups: Group[];
  onClose: () => void;
  onChangeSchool: () => void;
  onChangeClass: (school: School) => void;
  onChoose: (groups: Group[]) => void;
  /** 저장한 것을 모두 지운다. */
  onForget: () => void;
}) {
  const { profile, groups, onClose } = props;
  const loading = useMutation({
    mutationFn: () => request<School>(profile.code, "/school"),
    onSuccess: props.onChangeClass,
  });
  const labels = groups.map((group) => profile.choices[group.lessonId]?.label ?? group.name);
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Portal>
        <Dialog.Positioner>
          <Dialog.Backdrop />
          <Dialog.Content className={styles.dialog}>
            <Dialog.Header>
              <Dialog.Title>무엇을 바꿀까요?</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body className={styles.body}>
              {loading.error ? <Notice tone="critical">{messageOf(loading.error)}</Notice> : null}
              <Row
                label="반"
                value={className(profile)}
                loading={loading.isPending}
                onClick={() => loading.mutate()}
              />
              {groups.length > 0 && (
                <Row
                  label="이동수업 과목"
                  value={labels.join(", ")}
                  onClick={() => props.onChoose(groups)}
                />
              )}
              <Row label="학교" value={profile.school} onClick={props.onChangeSchool} />
              <div className={styles.forget}>
                <p className="t4Regular muted">
                  함께 쓰는 컴퓨터라면 다 본 뒤에 지워 주세요.
                  <br />
                  학교 코드와 고른 과목이 지워져요.
                </p>
                <ActionButton variant="neutralWeak" size="small" onClick={props.onForget}>
                  이 브라우저에서 지우기
                </ActionButton>
              </div>
            </Dialog.Body>
            <Dialog.Footer>
              <ActionButton variant="neutralWeak" size="medium" onClick={onClose}>
                닫기
              </ActionButton>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}

function Row(props: { label: string; value: string; loading?: boolean; onClick: () => void }) {
  return (
    <div className={styles.row}>
      <span>
        <span className="t3Regular muted">{props.label}</span>
        <strong className="t5Bold">{props.value}</strong>
      </span>
      <ActionButton
        variant="neutralWeak"
        size="small"
        aria-label={`${props.label} 바꾸기`}
        loading={props.loading}
        onClick={props.onClick}
      >
        바꾸기
      </ActionButton>
    </div>
  );
}
