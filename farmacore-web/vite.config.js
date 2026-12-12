import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: { "@": "/src" },
    },
    server: {
        port: 5183,
        allowedHosts: ["servidor.tail39da5c.ts.net"],
    },
    preview: {
        port: 5183,
        allowedHosts: ["servidor.tail39da5c.ts.net"],
    },
});
