import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["tests/setup.ts"],
    // Default 5 detik terlalu ketat di sini: layar About merender PhoneInput
    // (react-international-phone, daftar 200+ negara) yang berat di jsdom, dan saat file tes lain
    // jalan paralel dan memperebutkan CPU, render itu bisa tembus 6 detik. Gejalanya dulu muncul
    // sebagai kegagalan yang berpindah-pindah file tiap run -- noise yang menyamarkan regresi asli.
    testTimeout: 20_000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
      // `server-only` sengaja melempar error di luar React Server. Di tes, ganti modul kosong.
      "server-only": path.resolve(__dirname, "tests/stubs/server-only.ts"),
    },
  },
});
