import { useEffect, useRef } from "react";

const targets = new WeakMap<Element, (visible: boolean) => void>();
let observer: IntersectionObserver | undefined;

/** Cả trang dùng chung một bộ theo dõi */
function sharedObserver() {
    observer ??= new IntersectionObserver(entries => {
        for (const { target, isIntersecting } of entries) targets.get(target)?.(isIntersecting);
    });
    return observer;
}

/**
 * Khung ra khỏi màn hình thì gắn `data-paused` để dừng chuyển động (frames.css).
 * Ghi thẳng vào phần tử, không qua state: cuộn trang không làm React vẽ lại thẻ.
 */
export function usePausedOffscreen<T extends HTMLElement>(enabled: boolean) {
    const ref = useRef<T>(null);
    useEffect(() => {
        const element = ref.current;
        if (!enabled || !element || typeof IntersectionObserver === "undefined") return;
        targets.set(element, visible => element.toggleAttribute("data-paused", !visible));
        sharedObserver().observe(element);
        return () => {
            observer?.unobserve(element);
            targets.delete(element);
            element.removeAttribute("data-paused");
        };
    }, [enabled]);
    return ref;
}
