"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { ToastProvider } from "@/components/Toast";
import type { School } from "./api";
import { ChoiceStep } from "./ChoiceStep";
import { ClassStep } from "./ClassStep";
import type { Choices, Group } from "./choices";
import { NoticesScreen } from "./NoticesScreen";
import { forgetAll, notices, type Profile, profileStore, weeks } from "./profile";
import { SchoolStep } from "./SchoolStep";
import { TimetableScreen } from "./TimetableScreen";

type View = "school" | "class" | "choices" | "notices";

/**
 * 보던 화면을 주소에 적어 뒤로 가기로 돌아올 수 있게 한다.
 * 서버에 다시 묻지 않으므로 연결이 끊겨도 옮겨 다닐 수 있다.
 */
function go(view?: View, options: { notice?: string; replace?: boolean } = {}) {
  const query = new URLSearchParams({
    ...(view && { view }),
    ...(options.notice && { notice: options.notice }),
  }).toString();
  const url = query ? `/?${query}` : "/";
  if (options.replace) window.history.replaceState(null, "", url);
  else window.history.pushState(null, "", url);
}

const never = () => () => {};

/** 저장한 반은 브라우저만 알고 있으므로 브라우저에서 그린다. */
export function StudentApp() {
  const inBrowser = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  return inBrowser ? <Student /> : null;
}

/** 처음에는 학교 코드, 반, 이동수업을 차례로 정하고, 그다음부터는 바로 시간표를 보여준다. */
function Student() {
  const params = useSearchParams();
  const view = params.get("view");
  const [profile, setProfile] = useState(profileStore.load);
  /** 학교 코드를 확인했고 이제 반을 고른다. */
  const [found, setFound] = useState<{ code: string; school: School }>();
  /** 과목을 고를 이동수업. */
  const [groups, setGroups] = useState<Group[]>();
  const [queries] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );

  const save = (next: Profile) => {
    profileStore.save(next);
    setProfile(next);
  };
  /** 다 정했으므로 뒤로 가기로 정하던 화면에 돌아가지 않게 한다. */
  const finish = () => {
    setFound(undefined);
    setGroups(undefined);
    go(undefined, { replace: true });
  };

  const pickSchool = (code: string, school: School) => {
    const same =
      profile &&
      profile.school === school.name &&
      school.classes.some((item) => item.grade === profile.grade && item.number === profile.number);
    // 학교가 코드만 바꿨으면 반과 과목은 그대로 쓴다.
    if (same) {
      save({ ...profile, code });
      queries.clear();
      return finish();
    }
    setFound({ code, school });
    go("class");
  };
  const pickClass = (next: Profile, nextGroups: Group[]) => {
    weeks.clear();
    notices.clear();
    queries.clear();
    save(next);
    if (nextGroups.length === 0) return finish();
    setFound(undefined);
    setGroups(nextGroups);
    go("choices", { replace: true });
  };
  const choose = (choices: Choices) => {
    if (profile) save({ ...profile, choices: { ...profile.choices, ...choices } });
    finish();
  };
  const forget = () => {
    forgetAll();
    queries.clear();
    setProfile(undefined);
    finish();
  };

  const screen = () => {
    if (view === "class" && found) {
      return (
        <ClassStep
          code={found.code}
          school={found.school}
          current={profile?.school === found.school.name ? profile : undefined}
          onPicked={pickClass}
          onBack={() => go("school", { replace: true })}
        />
      );
    }
    if (!profile || view === "school") {
      return (
        <SchoolStep
          initial={found?.code ?? profile?.code ?? ""}
          onFound={pickSchool}
          // 처음이면 돌아갈 시간표가 없다.
          onCancel={profile && finish}
        />
      );
    }
    if (view === "choices" && groups) {
      return (
        <ChoiceStep groups={groups} choices={profile.choices} onDone={choose} onLater={finish} />
      );
    }
    if (view === "notices") {
      return (
        <NoticesScreen
          profile={profile}
          picked={params.get("notice") ?? undefined}
          onPick={(notice) => go("notices", { notice })}
          onBack={() => go()}
        />
      );
    }
    return (
      <TimetableScreen
        profile={profile}
        onOpenNotices={() => go("notices")}
        onChangeSchool={() => go("school")}
        onChangeClass={(school) => {
          setFound({ code: profile.code, school });
          go("class");
        }}
        onChoose={(next) => {
          setGroups(next);
          go("choices");
        }}
        onForget={forget}
      />
    );
  };

  return (
    <QueryClientProvider client={queries}>
      <ToastProvider>{screen()}</ToastProvider>
    </QueryClientProvider>
  );
}
