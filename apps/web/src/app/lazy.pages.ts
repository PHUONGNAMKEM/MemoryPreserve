import { lazyPage } from "./lazy.page";

/**
 * Trang có trình soạn thảo hoặc bộ phông của nó: tách khỏi gói chính,
 * để khách mới vào trang chủ không phải tải Tiptap.
 */
export const NewMemoryPage = lazyPage(() => import("../pages/memory.form.page").then(module => module.NewMemoryPage));
export const EditMemoryPage = lazyPage(() => import("../pages/memory.form.page").then(module => module.EditMemoryPage));
/** Chỉ người đã đăng nhập mới cần */
export const AlbumsPage = lazyPage(() => import("../pages/albums.page").then(module => module.AlbumsPage));
export const SettingsPage = lazyPage(() => import("../pages/settings.page").then(module => module.SettingsPage));
export const TrashPage = lazyPage(() => import("../pages/trash.page").then(module => module.TrashPage));
/** Kèm toàn bộ văn bản pháp lý của hai ngôn ngữ */
export const InfoPage = lazyPage(() => import("../pages/info.page").then(module => module.InfoPage));
/** Chỉ chủ trang mới mở */
export const AdminPage = lazyPage(() => import("../pages/admin.page").then(module => module.AdminPage));
/** Kéo thả (dnd-kit) chỉ dùng trong album */
export const AlbumDetailPage = lazyPage(() => import("../pages/album.detail.page").then(module => module.AlbumDetailPage));
export const MemoryDetailPage = lazyPage(() => import("../pages/memory.detail.page").then(module => module.MemoryDetailPage));
