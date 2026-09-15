import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: { environment: "jsdom", globals: true, setupFiles: ["tests/setup.ts"] },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
      // `server-only` sengaja melempar error di luar React Server. Di tes, ganti modul kosong.
      "server-only": path.resolve(__dirname, "tests/stubs/server-only.ts"),
    },
  },
});
