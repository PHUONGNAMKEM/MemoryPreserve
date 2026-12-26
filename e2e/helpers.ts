import { expect, type Page } from "@playwright/test";

/** Vẽ ảnh PNG ngay trong trình duyệt, khỏi giữ file ảnh mẫu trong repo */
export async function makePng(page: Page, width: number, height: number, color: string) {
    const base64 = await page.evaluate(
        ([w, h, fill]) => {
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const context = canvas.getContext("2d")!;
            context.fillStyle = fill;
            context.fillRect(0, 0, w, h);
            context.fillStyle = "#ffffff";
            context.fillRect(w * 0.3, h * 0.3, w * 0.4, h * 0.4);
            return canvas.toDataURL("image/png").split(",")[1]!;
        },
        [width, height, color] as const,
    );
    return { name: "anh.png", mimeType: "image/png", buffer: Buffer.from(base64, "base64") };
}

/** Đăng nhập bằng tài khoản mới tinh (dev-login), xong thì đứng ở Tường */
export async function signIn(page: Page, email: string) {
    await page.goto("/");
    await page.getByRole("link", { name: "Bắt đầu lưu kỷ niệm" }).click();
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page).toHaveURL(/\/wall$/);
}

/** Xoá tài khoản test, kéo theo mọi ảnh của nó trên kho ảnh */
export async function deleteAccount(page: Page) {
    await page.goto("/settings");
    await page.getByLabel("Gõ XOA để xác nhận").fill("XOA");
    await page.getByRole("button", { name: "Xoá vĩnh viễn" }).click();
    await expect(page).toHaveURL(/\/$/);
}
