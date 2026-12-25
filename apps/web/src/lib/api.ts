/** Lỗi từ API dạng `{ message, code }`. Giao diện dựa vào `code`, không hiện `message` (tiếng Anh) cho người dùng. */
export class ApiError extends Error {
    readonly status: number;
    readonly code: string;

    constructor(status: number, code: string, message: string) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.code = code;
    }
}

type ApiOptions = { method?: "GET" | "POST" | "PATCH" | "DELETE"; body?: unknown };

/**
 * Gọi API cùng origin (Vite proxy ở dev, nginx ở production). Cookie phiên tự đi kèm;
 * trình duyệt tự gửi header Origin cho request ghi nên qua được checkOrigin.
 */
export async function apiFetch<T>(path: string, { method = "GET", body }: ApiOptions = {}): Promise<T> {
    const response = await fetch(path, {
        method,
        credentials: "same-origin",
        headers: body === undefined ? { accept: "application/json" } : { accept: "application/json", "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.status === 204) return undefined as T;

    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) {
        const error = (data ?? {}) as { code?: unknown; message?: unknown };
        throw new ApiError(
            response.status,
            typeof error.code === "string" ? error.code : "UNKNOWN",
            typeof error.message === "string" ? error.message : response.statusText,
        );
    }
    return data as T;
}
