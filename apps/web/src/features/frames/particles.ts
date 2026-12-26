import type { FrameEffect } from "@memory/shared";

/** Cỡ nhỏ nhất và lớn nhất của hạt (px) */
const SIZES: Record<FrameEffect, [number, number]> = {
    snow: [3, 8],
    petals: [8, 14],
    leaves: [9, 15],
    hearts: [9, 18],
    confetti: [7, 12],
    fireflies: [3, 6],
    stars: [8, 18],
    bubbles: [7, 20],
};

const cache = new Map<string, Record<string, string>[]>();

/**
 * Vị trí, cỡ và nhịp của từng hạt. Dãy số "ngẫu nhiên" cố định theo hiệu ứng,
 * nên khung nào cũng vẽ ra giống nhau và ảnh chụp để so sánh không đổi giữa các lần chạy.
 */
export function particlesOf(effect: FrameEffect, count: number): Record<string, string>[] {
    const key = `${effect}.${count}`;
    const known = cache.get(key);
    if (known) return known;

    let seed = 7 + Object.keys(SIZES).indexOf(effect) * 101;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const [min, max] = SIZES[effect];
    const styles = Array.from({ length: count }, (_, index) => {
        const size = min + random() * (max - min);
        const duration = 6 + random() * 6;
        return {
            // Chia đều theo chiều ngang rồi xê dịch, để không có chỗ dồn cục
            "--x": `${(((index + random()) / count) * 94 + 1).toFixed(1)}%`,
            "--y": String(Math.round(random() * 92)),
            "--s": `${size.toFixed(1)}px`,
            "--k": (size / 20).toFixed(2),
            "--rot": `${Math.round(random() * 180)}deg`,
            "--d": `${duration.toFixed(1)}s`,
            "--delay": `${(-random() * duration).toFixed(1)}s`,
        };
    });
    cache.set(key, styles);
    return styles;
}
