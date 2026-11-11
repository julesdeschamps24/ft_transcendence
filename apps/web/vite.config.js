import process from "node:process";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

// The API in dev. Set API_PORT when 3000 is taken by something else.
const api = `http://localhost:${process.env.API_PORT ?? 3000}`;

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      "/api": api,
      // Socket.IO, WebSocket included
      "/socket.io": { target: api, ws: true },
    },
  },
});
