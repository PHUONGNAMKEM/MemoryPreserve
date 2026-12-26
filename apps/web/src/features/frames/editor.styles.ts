/** Nút lựa chọn trong trình chỉnh khung; ô radio hoặc checkbox thật nằm ẩn bên trong */
export const chip = (active: boolean) =>
    `cursor-pointer rounded-full border px-3.5 py-1.5 text-sm transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring ${
        active ? "border-fg bg-surface-strong text-fg" : "border-line text-fg-muted hover:text-fg"
    }`;
