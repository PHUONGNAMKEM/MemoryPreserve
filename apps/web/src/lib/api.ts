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

let onUnauthorized: (() => void) | null = null;

/** Đăng ký việc cần làm khi API báo phiên đã hết (401). Trả về hàm huỷ đăng ký. */
export function setUnauthorizedHandler(handler: () => void) {
    onUnauthorized = handler;
    return () => {
        if (onUnauthorized === handler) onUnauthorized = null;
    };
}

type ApiOptions = { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown; signal?: AbortSignal };

/**
 * Gọi API cùng origin (Vite proxy ở dev, nginx ở production). Cookie phiên tự đi kèm;
 * trình duyệt tự gửi header Origin cho request ghi nên qua được checkOrigin.
 */
export async function apiFetch<T>(path: string, { method = "GET", body, signal }: ApiOptions = {}): Promise<T> {
    // FormData (gửi ảnh): trình duyệt tự đặt content-type kèm boundary
    const isForm = body instanceof FormData;
    const request = fetch(path, {
        method,
        credentials: "same-origin",
        headers:
            body === undefined || isForm
                ? { accept: "application/json" }
                : { accept: "application/json", "content-type": "application/json" },
        body: body === undefined || isForm ? body : JSON.stringify(body),
        ...(signal && { signal }),
    });
    const response = await request.catch(() => {
        signal?.throwIfAborted(); // người dùng tự huỷ, không phải lỗi mạng
        throw new ApiError(0, "NETWORK", "Network request failed");
    });
    if (response.status === 204) return undefined as T;

    const data: unknown = await response.json().catch(() => {
        signal?.throwIfAborted();
        // Báo thành công mà nội dung cụt: kết nối đứt giữa chừng
        if (response.ok) throw new ApiError(0, "NETWORK", "Response was cut off");
        return null;
    });
    if (!response.ok) {
        if (response.status === 401 && path !== "/api/me") onUnauthorized?.();
        const error = (data ?? {}) as { code?: unknown; message?: unknown };
        throw new ApiError(
            response.status,
            typeof error.code === "string" ? error.code : "UNKNOWN",
            typeof error.message === "string" ? error.message : response.statusText,
        );
    }
    return data as T;
}
