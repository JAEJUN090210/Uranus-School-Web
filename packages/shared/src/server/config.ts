import "server-only";

/**
 * Uranus-School-Server의 주소. 브라우저는 이 주소를 모르며 웹 서버만 호출한다.
 * 개발할 때는 이 컴퓨터의 서버를 쓰고, 운영할 때는 반드시 정해야 한다.
 */
function serverUrl(path: string): string {
  const base =
    process.env.URANUS_API_URL ??
    (process.env.NODE_ENV === "production" ? undefined : "http://localhost:8080");
  if (!base) throw new Error("서버 주소를 URANUS_API_URL로 정해 주세요.");
  return `${base.replace(/\/$/, "")}${path}`;
}

export const apiUrl = (path: string) => serverUrl(`/api/v1${path}`);

/** 외부 프로그램이 API 키로 하는 조회. */
export const openApiUrl = (path: string) => serverUrl(`/api/open/v1${path}`);
