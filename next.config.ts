import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        condition: { path: /@seed-design[\\/]css[\\/]/ },
        loaders: ["./config/no-styles.cjs"],
        as: "*.css",
      },
    },
  },
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "x-content-type-options", value: "nosniff" },
        { key: "referrer-policy", value: "same-origin" },
        { key: "x-frame-options", value: "DENY" },
      ],
    },
    // 운영자 화면은 검색에 나오지 않게 한다.
    { source: "/operator/:path*", headers: [{ key: "x-robots-tag", value: "noindex" }] },
  ],
};

export default config;
