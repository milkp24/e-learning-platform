
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  // ชั่วคราวสำหรับทดสอบหน้าเว็บ: ส่ง /api ต่อไปที่ Flask ให้อยู่ origin เดียวกัน
  server: {
    proxy: {
      "/api": "http://localhost:5000",
    },
  },
});
