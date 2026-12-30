import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/animals": "http://localhost:8000",
      "/uploads": "http://localhost:8000",
    },
  },
});
