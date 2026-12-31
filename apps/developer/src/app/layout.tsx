import "@uranus/shared/design/styles.css";
import "@uranus/shared/design/base.css";
import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { Header } from "@/portal/Header";
import { Providers } from "@/portal/Providers";

export const metadata: Metadata = {
  title: { default: "Uranus School 개발자", template: "%s · Uranus School 개발자" },
  description: "우리 학교의 시간표와 공지를 조회하는 API",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function Layout({ children }: { children: ReactNode }) {
  // 요청마다 다른 nonce를 써야 하므로 미리 만들어 두지 않고 그때그때 그린다.
  await headers();
  return (
    <html lang="ko" data-theme="light" data-seed-color-mode="light-only">
      <body>
        <Providers>
          <Header />
          {children}
        </Providers>
      </body>
    </html>
  );
}
