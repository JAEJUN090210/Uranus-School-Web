import {
  ALL_PERMISSIONS,
  PERMISSIONS,
  type Permission,
  permissionName,
} from "@uranus/shared/apiKeys";
import { CheckField } from "@uranus/shared/components/CheckField";
import { TextAreaField } from "@uranus/shared/components/TextAreaField";
import styles from "./Keys.module.css";

export interface Wanted {
  permissions: Permission[];
  purpose: string;
}

export const NOTHING: Wanted = { permissions: [], purpose: "" };

/** 승인받을 조회와 용도. granted는 이미 쓸 수 있어 다시 묻지 않는 조회이다. */
export function PermissionFields(props: {
  label: string;
  granted?: Permission[];
  value: Wanted;
  onChange: (value: Wanted) => void;
  purposeError?: string;
}) {
  const { granted = [], value } = props;
  const toggle = (permission: Permission, on: boolean) => {
    const next = new Set(value.permissions);
    if (on) next.add(permission);
    else next.delete(permission);
    // 사유는 바뀐 수업이 있어야 볼 수 있다.
    if (!granted.includes("CHANGES")) {
      if (on && permission === "CHANGE_REASONS") next.add("CHANGES");
      if (!on && permission === "CHANGES") next.delete("CHANGE_REASONS");
    }
    props.onChange({ ...value, permissions: ALL_PERMISSIONS.filter((item) => next.has(item)) });
  };
  return (
    <>
      <fieldset className={styles.permissions}>
        <legend className="t4Medium">{props.label}</legend>
        {ALL_PERMISSIONS.filter((permission) => !granted.includes(permission)).map((permission) => (
          <div key={permission}>
            <CheckField
              label={permissionName(permission)}
              checked={value.permissions.includes(permission)}
              onCheckedChange={(on) => toggle(permission, on)}
            />
            <p className="t3Regular muted">{PERMISSIONS[permission][1]}</p>
          </div>
        ))}
      </fieldset>
      {value.permissions.length > 0 && (
        <TextAreaField
          label="어디에 쓰나요?"
          value={value.purpose}
          onValueChange={(purpose) => props.onChange({ ...value, purpose })}
          maxLength={500}
          error={props.purposeError}
        />
      )}
    </>
  );
}

export const purposeErrorOf = (wanted: Wanted) =>
  wanted.permissions.length > 0 && !wanted.purpose.trim()
    ? "학교 관리자가 보고 승인할 수 있게 적어 주세요."
    : undefined;
