import "server-only";

function setting(name: string, development: string): string {
  const value =
    process.env[name] ?? (process.env.NODE_ENV === "production" ? undefined : development);
  if (!value) throw new Error(`${name}을 정해 주세요.`);
  return value.replace(/\/$/, "");
}

/** 이 포털의 주소. 접속한 사람이 꾸밀 수 있는 Host 헤더를 믿지 않으려고 따로 정한다. */
export const siteUrl = (path: string) =>
  `${setting("URANUS_DEVELOPER_URL", "http://localhost:3001")}${path}`;

/** 문서에 적는 API의 주소. 외부 프로그램이 인터넷에서 부르는 주소이다. */
export const publicApiUrl = () =>
  `${setting("URANUS_PUBLIC_API_URL", "http://localhost:8080")}/api/open/v1`;
