import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Auth tests hash real passwords with bcryptjs; on a loaded machine a
    // multi-hash flow can exceed the 5 s default without anything being wrong.
    testTimeout: 20000,
  },
});
