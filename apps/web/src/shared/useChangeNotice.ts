import { useToast } from "@uranus/shared/components/Toast";
import { useEffect, useRef } from "react";
import type { Week } from "./week";

/** 같은 시간표를 다시 받았는데 내용이 다르면 알려준다. */
export function useChangeNotice(key: string, data: Week | undefined) {
  const last = useRef<{ key: string; data: Week }>(undefined);
  const toast = useToast();
  useEffect(() => {
    if (!data) return;
    const before = last.current;
    last.current = { key, data };
    if (before?.key === key && before.data !== data) toast("시간표가 바뀌었어요");
  }, [key, data, toast]);
}
