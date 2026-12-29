import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Where the backend runs. Set it only when the backend is not on its usual port.
const backendUrl = process.env.BACKEND_URL ?? "http://localhost:3000";

export default defineConfig({
    plugins: [react()],
    server: {
        // The browser talks only to this server, which passes the API requests to the backend.
        proxy: { "/api": backendUrl }
    }
});
