import { defineConfig, loadEnv } from "vite";
import tailwind from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  const localApi = {
    name: "local-workspace-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/api/")) return next();
        try {
          const { default: app } = await import("./api/index.js");
          app(req, res, next);
        } catch (error) {
          next(error);
        }
      });
    },
  };
  return {
    plugins: [tailwind(), localApi],
    build: { rollupOptions: { input: { main: "index.html", privacy: "privacy.html" } } },
  };
});
