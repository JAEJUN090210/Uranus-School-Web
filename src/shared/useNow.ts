import { useEffect, useState } from "react";

/** 오늘과 진행 중인 교시를 보여주기 위해 시각을 다시 읽는다. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15 * 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
