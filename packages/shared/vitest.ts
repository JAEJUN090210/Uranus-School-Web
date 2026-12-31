import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const shared = (path: string) => fileURLToPath(new URL(`./src/testing/${path}`, import.meta.url));

/** 모든 앱이 함께 쓰는 테스트 설정. src는 그 앱의 src 폴더이다. */
export const vitestConfig = (src: URL) =>
  defineConfig({
    plugins: [react()],
    resolve: {
      alias: [
        { find: /^@\//, replacement: fileURLToPath(src) },
        // 웹 서버에서만 불러야 한다는 표시. 테스트에서는 아무 일도 하지 않는다.
        { find: "server-only", replacement: shared("empty.ts") },
      ],
    },
    test: {
      environment: "jsdom",
      restoreMocks: true,
      setupFiles: shared("setup.ts"),
      css: false,
      server: { deps: { inline: [/@seed-design/] } },
    },
  });
