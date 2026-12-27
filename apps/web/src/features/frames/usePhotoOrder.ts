import { useState } from "react";

/** Hàng đầu trên điện thoại. Máy tính có 4 cột nhưng mạng thường nhanh, hai ảnh kia chỉ chậm hơn một nhịp */
const FIRST_PHOTOS = 2;

export type PhotoLoading = {
    /** Ảnh ở đầu trang thì tải ngay, còn lại chờ cuộn tới */
    eager?: boolean;
    /** Chưa tới lượt: chỉ hiện ảnh mờ */
    wait?: boolean;
    /** Ảnh đã tải xong hoặc hỏng */
    onSettled?: () => void;
};

/**
 * Thứ tự tải ảnh trong lưới: vài ảnh đầu trước, có một tấm xong thì các ảnh dưới mới bắt đầu.
 * Mạng chậm mà để cả chục ảnh chia nhau đường truyền thì tấm nào cũng lâu hiện (D-040).
 */
export function usePhotoOrder(): (index: number) => PhotoLoading {
    const [started, setStarted] = useState(false);
    return index => (index < FIRST_PHOTOS ? { eager: true, onSettled: () => setStarted(true) } : { wait: !started });
}
