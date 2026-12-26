import { Suspense, type ReactNode } from "react";
import type { RouteObject } from "react-router";
import { PageLoading } from "../components/layout/page.loading";
import { RootLayout } from "../components/layout/root.layout";
import { RouteError } from "../components/layout/route.error";
import { RequireAuth } from "../features/auth/require.auth";
import { AlbumsPage } from "../pages/albums.page";
import { DonatePage } from "../pages/donate.page";
import { HomePage } from "../pages/home.page";
import { InfoPage } from "../pages/info.page";
import { LoginPage } from "../pages/login.page";
import { NotFoundPage } from "../pages/not.found.page";
import { SettingsPage } from "../pages/settings.page";
import { TrashPage } from "../pages/trash.page";
import { WallPage } from "../pages/wall.page";
import { AdminPage, AlbumDetailPage, EditMemoryPage, MemoryDetailPage, NewMemoryPage } from "./lazy.pages";

/** Trang riêng của người dùng: phải đăng nhập; trang tải lười thì có chỗ chờ */
const privatePage = (page: ReactNode) => (
    <RequireAuth>
        <Suspense fallback={<PageLoading />}>{page}</Suspense>
    </RequireAuth>
);

/** Bảng route dùng chung cho trình duyệt (main.tsx) và test (createMemoryRouter) */
export const routes: RouteObject[] = [
    {
        path: "/",
        element: <RootLayout />,
        errorElement: <RouteError />,
        children: [
            { index: true, element: <HomePage /> },
            { path: "donate", element: <DonatePage /> },
            { path: "rules", element: <InfoPage page="rules" /> },
            { path: "privacy", element: <InfoPage page="privacy" /> },
            { path: "terms", element: <InfoPage page="terms" /> },
            { path: "data-deletion", element: <InfoPage page="dataDeletion" /> },
            { path: "login", element: <LoginPage /> },
            { path: "settings", element: privatePage(<SettingsPage />) },
            { path: "admin", element: privatePage(<AdminPage />) },
            { path: "wall", element: privatePage(<WallPage />) },
            { path: "albums", element: privatePage(<AlbumsPage />) },
            { path: "albums/:id", element: privatePage(<AlbumDetailPage />) },
            { path: "trash", element: privatePage(<TrashPage />) },
            { path: "memories/new", element: privatePage(<NewMemoryPage />) },
            { path: "memories/:id/edit", element: privatePage(<EditMemoryPage />) },
            { path: "m/:id", element: privatePage(<MemoryDetailPage />) },
            { path: "*", element: <NotFoundPage /> },
        ],
    },
];
