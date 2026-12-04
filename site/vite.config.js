import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" keeps asset paths relative so the build works from any sub-path
// (e.g. GitHub Pages). Routing is hash-based, so no server rewrites are needed.
export default defineConfig({
  base: "./",
  plugins: [react()],
});
