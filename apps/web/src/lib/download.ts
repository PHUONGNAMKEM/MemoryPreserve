import { toSearchText } from "@memory/shared";

/** "Đà Lạt, mùa mưa!" → "da-lat-mua-mua". Chỉ chữ không dấu và số, để tên file mở được ở mọi máy. */
export function fileSlug(text: string, fallback: string): string {
    const slug = toSearchText(text)
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 60)
        .replace(/^-+|-+$/g, "");
    return slug || fallback;
}

export function downloadBlob(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    // Thu hồi ngay thì Safari có lúc chưa kịp tải
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
