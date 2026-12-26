import { lazy } from "react";

/**
 * Trang có trình soạn thảo hoặc bộ phông của nó: tách khỏi gói chính,
 * để khách mới vào trang chủ không phải tải Tiptap.
 */
export const NewMemoryPage = lazy(() => import("../pages/memory.form.page").then(module => ({ default: module.NewMemoryPage })));
export const EditMemoryPage = lazy(() => import("../pages/memory.form.page").then(module => ({ default: module.EditMemoryPage })));
/** Kèm toàn bộ văn bản pháp lý của hai ngôn ngữ */
export const InfoPage = lazy(() => import("../pages/info.page").then(module => ({ default: module.InfoPage })));
/** Chỉ chủ trang mới mở */
export const AdminPage = lazy(() => import("../pages/admin.page").then(module => ({ default: module.AdminPage })));
/** Kéo thả (dnd-kit) chỉ dùng trong album */
export const AlbumDetailPage = lazy(() => import("../pages/album.detail.page").then(module => ({ default: module.AlbumDetailPage })));
export const MemoryDetailPage = lazy(() => import("../pages/memory.detail.page").then(module => ({ default: module.MemoryDetailPage })));
