import { lazy } from "react";

/**
 * Trang có trình soạn thảo hoặc bộ phông của nó: tách khỏi gói chính,
 * để khách mới vào trang chủ không phải tải Tiptap.
 */
export const NewMemoryPage = lazy(() => import("../pages/memory.form.page").then(module => ({ default: module.NewMemoryPage })));
export const EditMemoryPage = lazy(() => import("../pages/memory.form.page").then(module => ({ default: module.EditMemoryPage })));
export const MemoryDetailPage = lazy(() => import("../pages/memory.detail.page").then(module => ({ default: module.MemoryDetailPage })));
