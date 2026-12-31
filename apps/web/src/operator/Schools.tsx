import { IconMagnifyingglassLine } from "@karrotmarket/react-monochrome-icon";
import { ActionButton, PrefixIcon, SearchInput } from "@seed-design/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FormField } from "@uranus/shared/components/FormField";
import { Notice } from "@uranus/shared/components/Notice";
import { useToast } from "@uranus/shared/components/Toast";
import { fieldErrorsOf, messageOf } from "@uranus/shared/errors";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useState } from "react";
import { createSchool, type Me, useSchools } from "./data";
import styles from "./Operator.module.css";
import { SchoolDetail } from "./SchoolDetail";

const NEW = "new";
const compact = (text: string) => text.replace(/\s+/g, "").toLowerCase();

/** 학교 목록과 고른 학교. 고른 학교를 주소에 적어 뒤로 가기로 돌아올 수 있다. */
export function Schools({ me, onLogout }: { me: Me; onLogout: () => void }) {
  const router = useRouter();
  const picked = useSearchParams().get("school") ?? undefined;
  const open = (school?: string) =>
    router.push(school ? `/operator?school=${school}` : "/operator", { scroll: false });
  const schools = useSchools();
  const [search, setSearch] = useState("");

  const sorted = schools.data?.toSorted((a, b) => a.name.localeCompare(b.name, "ko"));
  const shown = sorted?.filter((school) =>
    compact(`${school.name} ${school.code}`).includes(compact(search)),
  );
  const selected = schools.data?.find((school) => school.id === picked);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <strong className="t7Bold">Uranus School</strong>
          <span className="t4Regular muted">{me.name}</span>
        </div>
        <ActionButton variant="neutralWeak" size="small" onClick={onLogout}>
          로그아웃
        </ActionButton>
      </header>
      <main className={styles.content} data-picked={picked ? "" : undefined}>
        <section className={`${styles.card} ${styles.list}`} aria-label="학교 목록">
          <div className={styles.title}>
            <h1 className="screenTitle">학교</h1>
            <ActionButton variant="neutralWeak" size="medium" onClick={() => open(NEW)}>
              학교 등록
            </ActionButton>
          </div>
          {schools.error ? <Notice tone="critical">{messageOf(schools.error)}</Notice> : null}
          {sorted && sorted.length > 0 && (
            <SearchInput.Root value={search} onValueChange={setSearch} className={styles.search}>
              <PrefixIcon svg={<IconMagnifyingglassLine />} />
              <SearchInput.Input aria-label="학교 찾기" placeholder="이름이나 코드로 찾기" />
            </SearchInput.Root>
          )}
          {sorted?.length === 0 && (
            <p className={`t5Regular ${styles.empty}`}>아직 등록한 학교가 없어요.</p>
          )}
          {sorted && sorted.length > 0 && shown?.length === 0 && (
            <p className={`t5Regular ${styles.empty}`}>찾는 학교가 없어요.</p>
          )}
          <ul className={styles.items}>
            {shown?.map((school) => (
              <li key={school.id}>
                <button
                  type="button"
                  className={styles.item}
                  aria-current={school.id === picked ? "true" : undefined}
                  onClick={() => open(school.id)}
                >
                  <span className="t5Bold">{school.name}</span>
                  <span className="t3Regular muted">학교 코드 {school.code}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className={`${styles.card} ${styles.detail}`} aria-label="학교 관리">
          <div className={styles.back}>
            <ActionButton variant="ghost" size="small" onClick={() => open()}>
              학교 목록으로
            </ActionButton>
          </div>
          {picked === NEW && <SchoolForm onCreated={open} onCancel={() => open()} />}
          {selected && <SchoolDetail key={selected.id} school={selected} />}
          {picked && picked !== NEW && schools.data && !selected && (
            <p className={`t5Regular ${styles.empty}`}>없는 학교예요. 목록에서 다시 골라 주세요.</p>
          )}
          {!picked && (
            <p className={`t5Regular ${styles.empty}`}>
              학교를 고르면 학교 관리자 계정을 발급하고 관리할 수 있어요.
            </p>
          )}
        </section>
      </main>
    </div>
  );
}

function SchoolForm(props: { onCreated: (id: string) => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [checked, setChecked] = useState(false);
  const toast = useToast();
  const queries = useQueryClient();
  const creating = useMutation({
    mutationFn: () => createSchool(name.trim()),
    onSuccess: async (school) => {
      await queries.invalidateQueries();
      props.onCreated(school.id);
      toast(`${school.name}, 등록했어요`);
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setChecked(true);
    if (name.trim() && !creating.isPending) creating.mutate();
  };
  const fieldError = fieldErrorsOf(creating.error).name;
  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <h2 className="t7Bold">학교 등록</h2>
      <FormField
        label="학교 이름"
        error={checked && !name.trim() ? "학교 이름을 입력해 주세요." : fieldError}
        value={name}
        onValueChange={(value) => {
          creating.reset();
          setName(value);
        }}
        maxLength={100}
        autoFocus
      />
      {creating.error && !fieldError ? (
        <Notice tone="critical">{messageOf(creating.error)}</Notice>
      ) : null}
      <div className={styles.actions}>
        <ActionButton type="button" variant="neutralWeak" size="large" onClick={props.onCancel}>
          취소
        </ActionButton>
        <ActionButton type="submit" variant="brandSolid" size="large" loading={creating.isPending}>
          등록하기
        </ActionButton>
      </div>
    </form>
  );
}
