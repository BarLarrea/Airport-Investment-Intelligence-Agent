// Starts the page: loads the fonts and the shared styles, and shows the application.

import "@fontsource-variable/mona-sans";
import "@fontsource-variable/heebo";
import "./styles/tokens.css";
import "./styles/global.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";

const root = document.getElementById("root")!;

createRoot(root).render(
    <StrictMode>
        <App />
    </StrictMode>
);
