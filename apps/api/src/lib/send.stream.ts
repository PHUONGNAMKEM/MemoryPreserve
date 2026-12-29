import type { Readable, Writable } from "node:stream";
import { pipeline } from "node:stream/promises";

/**
 * Gửi một luồng tới hết. Lỗi giữa chừng thì đã gửi một phần rồi, chỉ còn cách ngắt kết nối; trả lỗi về để nơi gọi ghi log.
 * Người dùng đóng tab hay bấm huỷ thì không phải lỗi: trả null.
 * Phân biệt bằng loại lỗi, vì `pipeline` huỷ luôn kết nối trước khi báo: nhìn `req.destroyed` thì hai trường hợp giống nhau.
 */
export async function sendStream(source: Readable, res: Writable): Promise<Error | null> {
    try {
        await pipeline(source, res);
        return null;
    } catch (error) {
        res.destroy();
        const { code, name } = error as NodeJS.ErrnoException;
        return code === "ERR_STREAM_PREMATURE_CLOSE" || name === "AbortError" ? null : (error as Error);
    }
}
