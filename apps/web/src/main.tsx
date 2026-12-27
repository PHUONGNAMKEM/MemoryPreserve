import "./styles/ui.fonts.css";
import "./styles/index.css";
import "./i18n";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { AppProviders } from "./app/providers";
import { routes } from "./app/routes";

const container = document.getElementById("root");
if (!container) throw new Error("Missing #root element");

const router = createBrowserRouter(routes);

createRoot(container).render(
    <StrictMode>
        <AppProviders>
            <RouterProvider router={router} />
        </AppProviders>
    </StrictMode>,
);
