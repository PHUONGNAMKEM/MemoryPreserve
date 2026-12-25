import { describe, expect, it, vi } from "vitest";
import { startStarfield } from "./starfield";

/** Context 2D giả: ghi lại tên các lệnh vẽ được gọi */
function createFakeContext() {
    const calls: string[] = [];
    const gradient = { addColorStop: () => {} };
    const context = new Proxy(
        {},
        {
            get: (_target, property) => {
                if (property === "createRadialGradient" || property === "createLinearGradient") return () => gradient;
                return () => {
                    calls.push(String(property));
                };
            },
            set: () => true,
        },
    );
    return { context, calls };
}

function setupFakeCanvas({ reducedMotion }: { reducedMotion: boolean }) {
    const fake = createFakeContext();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(fake.context as never);
    vi.spyOn(window, "matchMedia").mockReturnValue({ matches: reducedMotion } as MediaQueryList);
    return fake;
}

describe("startStarfield", () => {
    it("không lỗi khi trình duyệt không hỗ trợ canvas 2D", () => {
        const stop = startStarfield(document.createElement("canvas"));
        expect(() => stop()).not.toThrow();
    });

    it("giảm chuyển động: vẽ tĩnh một lần, không chạy vòng lặp", () => {
        const { calls } = setupFakeCanvas({ reducedMotion: true });
        const requestFrame = vi.spyOn(window, "requestAnimationFrame");

        const stop = startStarfield(document.createElement("canvas"));

        expect(calls).toContain("drawImage");
        expect(requestFrame).not.toHaveBeenCalled();
        stop();
    });

    it("chuyển động bình thường: chạy vòng lặp, dừng thì huỷ khung hình và gỡ listener", () => {
        setupFakeCanvas({ reducedMotion: false });
        const requestFrame = vi.spyOn(window, "requestAnimationFrame").mockReturnValue(42);
        const cancelFrame = vi.spyOn(window, "cancelAnimationFrame");
        const removeWindowListener = vi.spyOn(window, "removeEventListener");
        const removeDocumentListener = vi.spyOn(document, "removeEventListener");

        const stop = startStarfield(document.createElement("canvas"));
        expect(requestFrame).toHaveBeenCalledTimes(1);

        stop();
        expect(cancelFrame).toHaveBeenLastCalledWith(42);
        const windowEvents = removeWindowListener.mock.calls.map(([type]) => type);
        expect(windowEvents).toEqual(expect.arrayContaining(["resize", "scroll"]));
        expect(removeDocumentListener.mock.calls.map(([type]) => type)).toContain("visibilitychange");
    });
});
