import { vitestConfig } from "@uranus/shared/vitest";

export default vitestConfig(new URL("./src/", import.meta.url));
