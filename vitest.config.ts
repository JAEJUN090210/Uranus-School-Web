import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const src = fileURLToPath(new URL("./src", import.meta.url));
const empty = fileURLToPath(new URL("./src/testing/empty.ts", import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^@\//, replacement: `${src}/` },
      // 웹 서버에서만 불러야 한다는 표시. 테스트에서는 아무 일도 하지 않는다.
      { find: "server-only", replacement: empty },
    ],
  },
  test: {
    environment: "jsdom",
    restoreMocks: true,
    setupFiles: "./src/testing/setup.ts",
    css: false,
    server: { deps: { inline: [/@seed-design/] } },
  },
});
