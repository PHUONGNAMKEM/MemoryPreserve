import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { buttonStyles } from "./button.styles";

type DialogProps = {
    /** id của tiêu đề hoặc câu hỏi trong hộp thoại */
    labelledBy: string;
    className: string;
    role?: "alertdialog";
    /** Nhấn Esc hoặc bấm ra ngoài. Người dùng có thể bấm nhầm: nơi gọi phải giữ lại những gì họ đang làm dở (D-034). */
    onDismiss: () => void;
    /** Đang gửi dữ liệu: chưa cho đóng */
    busy?: boolean;
    /** Có việc sẽ mất nếu lỡ tay đóng: bấm ra ngoài không đóng, Esc và nút đóng vẫn dùng được */
    keepOnOutsideClick?: boolean;
    children: ReactNode;
};

/** Khung chung của mọi hộp thoại. Vẽ thẳng vào body nên không nằm trong <form> của trang. */
export function Dialog({ labelledBy, className, role, onDismiss, busy = false, keepOnOutsideClick = false, children }: DialogProps) {
    const ref = useRef<HTMLDialogElement>(null);
    const pressedOutside = useRef(false);

    // Layout effect: phải đóng trước khi React gỡ <dialog>, trình duyệt mới trả tiêu điểm về nút đã mở nó
    useLayoutEffect(() => {
        const dialog = ref.current;
        dialog?.showModal();
        return () => dialog?.close();
    }, []);

    // Nội dung phủ kín hộp thoại, nên sự kiện rơi đúng vào <dialog> nghĩa là bấm trên nền mờ phía sau.
    // Sự kiện của hộp thoại con cũng nổi lên tới đây qua cây React: so currentTarget để bỏ qua.
    return createPortal(
        <dialog
            ref={ref}
            role={role}
            aria-labelledby={labelledBy}
            onCancel={event => {
                // Đóng hộp chọn file cũng phát ra "cancel"
                if (event.target !== event.currentTarget) return;
                event.preventDefault();
                if (!busy) onDismiss();
            }}
            // Trình duyệt tự đóng, ví dụ nhấn Esc hai lần liền
            onClose={event => {
                if (event.target === event.currentTarget && !event.currentTarget.open) onDismiss();
            }}
            onPointerDown={event => void (pressedOutside.current = event.target === event.currentTarget)}
            onClick={event => {
                // Phải nhấn xuống VÀ thả ra ở ngoài: bôi đen chữ hay kéo thanh trượt lố ra ngoài thì không tính.
                // detail > 1 là cú bấm thứ hai của nháy đúp vào nút mở.
                const outside = pressedOutside.current && event.target === event.currentTarget && event.detail <= 1;
                pressedOutside.current = false;
                if (outside && !busy && !keepOnOutsideClick) onDismiss();
            }}
            className={`m-auto overflow-hidden border border-line bg-canvas p-0 text-fg backdrop:bg-black/60 ${className}`}
        >
            {children}
        </dialog>,
        document.body,
    );
}

type ConfirmDialogProps = {
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
    onCancel: () => void;
};

/** Hỏi lại trước khi xoá. Bấm ra ngoài hay nhấn Esc đều là không xoá. */
export function ConfirmDialog({ message, confirmLabel, onConfirm, onCancel }: ConfirmDialogProps) {
    const { t } = useTranslation();
    const id = useId();
    return (
        <Dialog role="alertdialog" labelledBy={id} onDismiss={onCancel} className="w-[min(26rem,calc(100vw-2rem))] rounded-2xl">
            <div className="p-6">
                <p id={id}>{message}</p>
                <div className="mt-6 flex flex-wrap justify-end gap-2">
                    <button type="button" className={buttonStyles.secondary} onClick={onCancel}>
                        {t("common.cancel")}
                    </button>
                    <button type="button" className={buttonStyles.primary} onClick={onConfirm}>
                        {confirmLabel}
                    </button>
                </div>
            </div>
        </Dialog>
    );
}
