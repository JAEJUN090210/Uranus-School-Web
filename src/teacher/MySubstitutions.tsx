import { placeOf } from "@/shared/labels";
import styles from "./Changes.module.css";
import { useMySubstitutions } from "./data";
import screen from "./Screen.module.css";

/** 그 주에 내가 빠지거나 대신하는 수업과 사유. 없으면 아무것도 보여주지 않는다. */
export function MySubstitutions({ monday }: { monday: string }) {
  const items = useMySubstitutions(monday).data ?? [];
  if (items.length === 0) return null;
  return (
    <section className={`${screen.card} ${styles.fixed}`} aria-label="이번 주 대강">
      <h2 className="t6Bold">대강</h2>
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.id}>
            <strong className="t4Bold">{placeOf(item)}</strong>
            <span className="t4Regular">
              {item.classes.join(", ")} {item.lesson}
            </span>
            <span className="t4Regular">
              {item.teacher.name} → {item.substitute.name}
            </span>
            <span className="t4Regular muted">{item.reason ?? "사유 없음"}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
