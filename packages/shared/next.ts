import type { NextConfig } from "next";

type Headers = Awaited<ReturnType<NonNullable<NextConfig["headers"]>>>;

/** 모든 앱이 함께 쓰는 Next.js 설정. headers는 그 앱에만 더할 응답 헤더이다. */
export const nextConfig = (headers: Headers = []): NextConfig => ({
  // 도커 이미지를 만들 때만 쓴다. Windows에서는 심볼릭 링크를 만들지 못해 빌드가 실패할 수 있다.
  output: process.env.BUILD_STANDALONE ? "standalone" : undefined,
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
