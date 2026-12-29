import { Suspense, type ComponentType, type ReactNode } from "react";
import type { RouteObject } from "react-router";
import { PageLoading } from "../components/layout/page.loading";
import { RootLayout } from "../components/layout/root.layout";
import { RouteError } from "../components/layout/route.error";
import { RequireAuth } from "../features/auth/require.auth";
import { DonatePage } from "../pages/donate.page";
import { HomePage } from "../pages/home.page";
import { LoginPage } from "../pages/login.page";
import { NotFoundPage } from "../pages/not.found.page";
import { WallPage } from "../pages/wall.page";
import {
    AdminPage,
    AlbumDetailPage,
    AlbumsPage,
    EditMemoryPage,
    InfoPage,
    MemoryDetailPage,
    NewMemoryPage,
    SettingsPage,
    TrashPage,
} from "./lazy.pages";

const suspended = (page: ReactNode) => <Suspense fallback={<PageLoading />}>{page}</Suspense>;

/** Trang riêng của người dùng: phải đăng nhập. Mã của trang tải song song với việc hỏi đã đăng nhập chưa. */
const privatePage = (Page: ComponentType & { preload: () => Promise<unknown> }) => (
    <RequireAuth preload={Page.preload}>{suspended(<Page />)}</RequireAuth>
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
            { path: "rules", element: suspended(<InfoPage page="rules" />) },
            { path: "privacy", element: suspended(<InfoPage page="privacy" />) },
            { path: "terms", element: suspended(<InfoPage page="terms" />) },
            { path: "data-deletion", element: suspended(<InfoPage page="dataDeletion" />) },
            { path: "login", element: <LoginPage /> },
            { path: "settings", element: privatePage(SettingsPage) },
            { path: "admin", element: privatePage(AdminPage) },
            {
                // Trang đầu tiên của mọi người đã đăng nhập: nằm trong gói chính, không mất thêm một lượt tải mã
                path: "wall",
                element: (
                    <RequireAuth>
                        <WallPage />
                    </RequireAuth>
                ),
            },
            { path: "albums", element: privatePage(AlbumsPage) },
            { path: "albums/:id", element: privatePage(AlbumDetailPage) },
            { path: "trash", element: privatePage(TrashPage) },
            { path: "memories/new", element: privatePage(NewMemoryPage) },
            { path: "memories/:id/edit", element: privatePage(EditMemoryPage) },
            { path: "m/:id", element: privatePage(MemoryDetailPage) },
            { path: "*", element: <NotFoundPage /> },
        ],
    },
];
