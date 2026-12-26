type Options = { limit: number; windowMs: number; now?: () => number };

/**
 * Giới hạn số lần theo khoá (ví dụ userId) trong một cửa sổ trượt. Đếm trong bộ nhớ:
 * đủ dùng vì API chạy một tiến trình; khởi động lại thì đếm lại từ đầu.
 */
export function createRateLimiter({ limit, windowMs, now = Date.now }: Options) {
    const hits = new Map<string, number[]>();
    let lastSweep = now();

    return {
        /** Ghi nhận một lần. Trả số giây phải chờ nếu đã quá giới hạn, 0 nếu được phép. */
        take(key: string): number {
            const time = now();
            const since = time - windowMs;
            if (time - lastSweep > windowMs) {
                lastSweep = time;
                for (const [entry, times] of hits) if ((times.at(-1) ?? 0) <= since) hits.delete(entry);
            }
            const recent = (hits.get(key) ?? []).filter(hit => hit > since);
            hits.set(key, recent);
            if (recent.length >= limit) return Math.max(1, Math.ceil(((recent[0] ?? time) + windowMs - time) / 1000));
            recent.push(time);
            return 0;
        },
    };
}
