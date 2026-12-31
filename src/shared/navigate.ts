/**
 * 보던 화면을 주소에 적어 뒤로 가기로 돌아올 수 있게 한다. 값이 없는 것은 적지 않는다.
 * 서버에 다시 묻지 않으므로 연결이 끊겨도 옮겨 다닐 수 있다.
 */
export function navigate(
  path: string,
  query: Record<string, string | undefined> = {},
  options: { replace?: boolean } = {},
) {
  const search = new URLSearchParams(
    Object.entries(query).filter((entry): entry is [string, string] => entry[1] !== undefined),
  ).toString();
  const url = search ? `${path}?${search}` : path;
  if (options.replace) window.history.replaceState(null, "", url);
  else window.history.pushState(null, "", url);
}
