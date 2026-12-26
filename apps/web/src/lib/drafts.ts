/** Khoá localStorage của nháp: memory.draft.<userId>.<memoryId | new> */
export const DRAFT_PREFIX = "memory.draft.";

/**
 * Phần đang làm dở trong các popup, giữ tới khi tải lại trang.
 * Bấm nhầm ra ngoài làm popup đóng thì mở lại vẫn còn nguyên (D-034).
 */
export const popupDrafts = new Map<string, unknown>();

/** Nháp là nội dung riêng tư: đăng xuất thì xoá, để người dùng chung máy không đọc được */
export function clearAllDrafts() {
    popupDrafts.clear();
    try {
        for (const key of Object.keys(localStorage)) {
            if (key.startsWith(DRAFT_PREFIX)) localStorage.removeItem(key);
        }
    } catch {
        // Trình duyệt chặn localStorage thì cũng không có nháp nào
    }
}
