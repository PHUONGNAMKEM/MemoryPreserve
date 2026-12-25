import type { Request } from "express";

/** Đọc một cookie từ header (không cần cookie-parser). Trả về undefined nếu không có hoặc giá trị hỏng. */
export function readCookie(req: Request, name: string): string | undefined {
    const header = req.headers.cookie;
    if (!header) return undefined;
    for (const part of header.split(";")) {
        const index = part.indexOf("=");
        if (index === -1) continue;
        if (part.slice(0, index).trim() !== name) continue;
        const raw = part.slice(index + 1).trim();
        try {
            return decodeURIComponent(raw);
        } catch {
            return undefined;
        }
    }
    return undefined;
}
