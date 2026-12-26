import { useCallback, useEffect, useRef, useState } from "react";
import { DRAFT_PREFIX } from "../../lib/drafts";

const SAVE_DELAY_MS = 400;

function read<T>(key: string): Partial<T> | null {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
        return typeof value === "object" && value !== null ? (value as Partial<T>) : null;
    } catch {
        return null;
    }
}

/**
 * Giá trị form không mất khi lỡ đóng tab: mỗi thay đổi được giữ trong trình duyệt tới khi lưu xong.
 * `restored` là true khi form mở ra với nháp còn dở.
 */
export function useDraft<T extends object>(name: string, initial: T) {
    const key = DRAFT_PREFIX + name;
    const [saved] = useState(() => read<T>(key));
    const [value, setValue] = useState<T>(() => (saved ? { ...initial, ...saved } : initial));
    const [restored, setRestored] = useState(saved !== null);
    const dirty = useRef(false);
    /** Giá trị mới nhất, kể cả khi lần vẽ sau chưa chạy: việc lưu chờ ảnh tải lên cần nó */
    const newest = useRef(value);

    /** Ghi nháp ngay, không chờ ngừng gõ */
    const flush = useCallback(() => {
        if (!dirty.current) return;
        try {
            localStorage.setItem(key, JSON.stringify(newest.current));
        } catch {
            // Bộ nhớ trình duyệt đầy hoặc bị chặn: form vẫn dùng được, chỉ không có nháp
        }
    }, [key]);

    useEffect(() => {
        const timer = setTimeout(flush, SAVE_DELAY_MS);
        window.addEventListener("pagehide", flush); // đóng tab ngay sau khi gõ
        return () => {
            clearTimeout(timer);
            window.removeEventListener("pagehide", flush);
        };
    }, [flush, value]);

    const change = useCallback((part: Partial<T>) => {
        dirty.current = true;
        newest.current = { ...newest.current, ...part };
        setValue(newest.current);
    }, []);

    /** Gọi sau khi lưu xong */
    const clear = useCallback(() => {
        dirty.current = false;
        try {
            localStorage.removeItem(key);
        } catch {
            // như trên
        }
        setRestored(false);
    }, [key]);

    /** Bỏ nháp, quay về giá trị ban đầu */
    const discard = useCallback(() => {
        clear();
        newest.current = initial;
        setValue(initial);
    }, [clear, initial]);

    const latest = useCallback(() => newest.current, []);

    return { value, latest, change, restored, flush, clear, discard };
}
