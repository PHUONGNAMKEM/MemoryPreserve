/** Kiểu nút dùng chung (chuỗi class Tailwind). Dùng cho cả <button> và <Link>. */
const base =
    "inline-flex items-center justify-center gap-2 rounded-full text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2";

export const buttonStyles = {
    primary: `${base} bg-linear-to-r from-accent to-accent-2 px-5 py-2.5 text-on-accent shadow-lg shadow-accent/25 hover:brightness-110`,
    secondary: `${base} border border-line bg-surface px-5 py-2.5 text-fg hover:bg-surface-strong`,
    /** Tính năng chưa mở: trông như nút nhưng không bấm được */
    upcoming: `${base} cursor-not-allowed border border-dashed border-line px-5 py-2.5 text-fg-muted`,
    icon: "inline-flex size-10 items-center justify-center rounded-full text-fg-muted transition hover:bg-surface-strong hover:text-fg",
    pill: "inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-fg-muted transition hover:bg-surface-strong hover:text-fg",
} as const;
