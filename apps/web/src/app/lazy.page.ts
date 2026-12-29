import { lazy, type ComponentType } from "react";

/**
 * `lazy` của React kèm `preload()` để tải mã trước khi cần vẽ.
 * Mã đã có sẵn thì vẽ luôn trong lượt đó. Đưa cho React một Promise thường thì nó vẫn hiện chỗ chờ,
 * rồi giữ chỗ chờ ít nhất 300 ms cho đỡ nháy, dù không còn gì phải chờ.
 */
export function lazyPage<Props extends object>(load: () => Promise<ComponentType<Props>>) {
    type Module = { default: ComponentType<Props> };
    let ready: Module | undefined;
    const preload = () => load().then(Page => (ready = { default: Page }));
    const Page = lazy(() => (ready ? resolved(ready) : preload()));
    return Object.assign(Page, { preload });
}

/** Promise gọi lại ngay, không đợi tới lượt microtask sau */
const resolved = <T>(value: T) => ({ then: (done: (value: T) => void) => done(value) }) as Promise<T>;
