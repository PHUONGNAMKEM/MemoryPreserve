/**
 * Lỗi có chủ đích, trả về client dạng `{ message, code }` với HTTP status tương ứng.
 * Client dựa vào `code` (ổn định) để hiện thông báo theo ngôn ngữ, không dựa vào `message`.
 */
export class HttpError extends Error {
    readonly status: number;
    readonly code: string;

    /** `cause` là lỗi gốc: chỉ ghi vào log, không gửi cho client */
    constructor(status: number, code: string, message: string = code, options?: { cause: unknown }) {
        super(message, options);
        this.name = "HttpError";
        this.status = status;
        this.code = code;
    }
}
