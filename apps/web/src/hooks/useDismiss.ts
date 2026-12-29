import { useEffect, useEffectEvent, type RefObject } from "react";

/** Đóng menu khi bấm ra ngoài hoặc nhấn Escape (D-034). `ref` bọc cả nút mở (đứng đầu) lẫn menu. */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, onDismiss: () => void) {
    const dismiss = useEffectEvent(onDismiss);
    useEffect(() => {
        if (!open) return;
        const onPointer = (event: PointerEvent) => {
            if (!ref.current?.contains(event.target as Node)) dismiss();
        };
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== "Escape") return;
            // Đang đứng ở một link trong menu: đưa về nút mở, không thì bàn phím bị ném về đầu trang
            if (ref.current?.contains(document.activeElement)) ref.current.querySelector("button")?.focus();
            dismiss();
        };
        document.addEventListener("pointerdown", onPointer);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("pointerdown", onPointer);
            document.removeEventListener("keydown", onKey);
        };
    }, [ref, open]);
}
