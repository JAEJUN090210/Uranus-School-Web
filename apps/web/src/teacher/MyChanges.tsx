import { placeOf } from "@/shared/labels";
import styles from "./Changes.module.css";
import { useMyMakeups, useMySubstitutions } from "./data";
import screen from "./Screen.module.css";

/** 그 주에 내가 빠지거나 대신하는 수업과 내가 하는 보강, 그 사유. 없으면 아무것도 보여주지 않는다. */
export function MyChanges({ monday }: { monday: string }) {
  const substitutions = useMySubstitutions(monday).data ?? [];
  const makeups = useMyMakeups(monday).data ?? [];
  const rows = (title: string, items: { id: string; cells: (string | null)[] }[]) =>
    items.length > 0 && (
      <section className={`${screen.card} ${styles.fixed}`} aria-label={`이번 주 ${title}`}>
        <h2 className="t6Bold">{title}</h2>
        <ul className={styles.list}>
          {items.map(({ id, cells: [place, lesson, who, reason] }) => (
            <li key={id}>
              <strong className="t4Bold">{place}</strong>
              <span className="t4Regular">{lesson}</span>
              <span className="t4Regular">{who}</span>
              <span className="t4Regular muted">{reason ?? "사유 없음"}</span>
            </li>
          ))}
        </ul>
      </section>
    );
  return (
    <>
      {rows(
        "대강",
        substitutions.map((item) => ({
          id: item.id,
          cells: [
            placeOf(item),
            `${item.classes.join(", ")} ${item.lesson}`,
            `${item.teacher.name} → ${item.substitute.name}`,
            item.reason,
          ],
        })),
      )}
      {rows(
        "보강",
        makeups.map((item) => ({
          id: item.id,
          cells: [
            placeOf(item),
            `${item.schoolClass} ${item.lesson}`,
            item.room ?? "교실 정하지 않음",
            item.reason,
          ],
        })),
      )}
    </>
  );
}
