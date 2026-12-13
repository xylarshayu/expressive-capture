import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// Excalidraw loads these from `${EXCALIDRAW_ASSET_PATH}excalidraw-assets/`. Serve
// them from the app's own origin so the editor needs no remote font source.
const EXCALIDRAW_FONTS = [
  "Virgil.woff2",
  "Cascadia.woff2",
  "Assistant-Regular.woff2",
  "Assistant-Medium.woff2",
  "Assistant-SemiBold.woff2",
  "Assistant-Bold.woff2",
];

function excalidrawFonts(): Plugin {
  const source = (name: string) =>
    readFileSync(new URL(`./node_modules/@excalidraw/excalidraw/dist/excalidraw-assets/${name}`, import.meta.url));
  return {
    name: "excalidraw-fonts",
    configureServer(server) {
      server.middlewares.use("/excalidraw-assets", (request, response, next) => {
        const name = request.url?.slice(1) ?? "";
        if (!EXCALIDRAW_FONTS.includes(name)) return next();
        response.setHeader("Content-Type", "font/woff2");
        response.end(source(name));
      });
    },
    generateBundle() {
      for (const name of EXCALIDRAW_FONTS) {
        this.emitFile({ type: "asset", fileName: `excalidraw-assets/${name}`, source: source(name) });
      }
    },
  };
}

// @ts-expect-error process is a nodejs global
const host = process.env.TAURI_DEV_HOST;

// https://vite.dev/config/
export default defineConfig(async () => ({
  plugins: [react(), excalidrawFonts()],

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));
