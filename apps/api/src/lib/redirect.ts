/**
 * Chống open redirect: chỉ nhận đường dẫn nội bộ dạng "/abc".
 * Từ chối "//evil.com", "/\evil.com", URL tuyệt đối, ký tự điều khiển; sai thì về "/".
 */
export function safeRedirectPath(value: unknown): string {
    if (typeof value !== "string" || value.length === 0 || value.length > 512) return "/";
    if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
    if (value.includes("\\") || /\p{Cc}/u.test(value)) return "/";
    // Thử ghép với một origin giả: nếu origin đổi thì đường dẫn đang trỏ ra ngoài
    const base = "http://memory.invalid";
    try {
        const url = new URL(value, base);
        if (url.origin !== base) return "/";
        return url.pathname + url.search + url.hash;
    } catch {
        return "/";
    }
}
