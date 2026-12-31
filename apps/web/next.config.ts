import { nextConfig } from "@uranus/shared/next";

export default nextConfig([
  // 운영자 화면은 검색에 나오지 않게 한다.
  { source: "/operator/:path*", headers: [{ key: "x-robots-tag", value: "noindex" }] },
]);
