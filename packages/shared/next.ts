import type { NextConfig } from "next";

type Headers = Awaited<ReturnType<NonNullable<NextConfig["headers"]>>>;

/** 모든 앱이 함께 쓰는 Next.js 설정. headers는 그 앱에만 더할 응답 헤더이다. */
export const nextConfig = (headers: Headers = []): NextConfig => ({
  poweredByHeader: false,
  transpilePackages: ["@uranus/shared"],
  turbopack: {
    rules: {
      "*.css": {
        condition: { path: /@seed-design[\\/]css[\\/]/ },
        loaders: ["@uranus/shared/no-styles.cjs"],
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
    ...headers,
  ],
});
