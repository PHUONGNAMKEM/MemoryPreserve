import type { RouteObject } from "react-router";
import { RootLayout } from "../components/layout/root.layout";
import { RouteError } from "../components/layout/route.error";
import { HomePage } from "../pages/home.page";
import { InfoPage } from "../pages/info.page";
import { NotFoundPage } from "../pages/not.found.page";

/** Bảng route dùng chung cho trình duyệt (main.tsx) và test (createMemoryRouter) */
export const routes: RouteObject[] = [
    {
        path: "/",
        element: <RootLayout />,
        errorElement: <RouteError />,
        children: [
            { index: true, element: <HomePage /> },
            { path: "donate", element: <InfoPage page="donate" /> },
            { path: "rules", element: <InfoPage page="rules" /> },
            { path: "privacy", element: <InfoPage page="privacy" /> },
            { path: "terms", element: <InfoPage page="terms" /> },
            { path: "*", element: <NotFoundPage /> },
        ],
    },
];
