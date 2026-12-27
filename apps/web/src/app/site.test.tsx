import { DEFAULT_SITE_SETTINGS, type AdminSettings, type SiteInfo } from "@memory/shared";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../i18n";
import { makeMe, mockApi } from "../test/api.mock";
import { AppProviders } from "./providers";
import { routes } from "./routes";

const SLOW = { timeout: 15_000 };

function renderApp(entry: string) {
    const router = createMemoryRouter(routes, { initialEntries: [entry] });
    render(
        <AppProviders>
            <RouterProvider router={router} />
        </AppProviders>,
    );
    return router;
}

const site = (extra: Partial<SiteInfo> = {}) => ({
    "GET /api/site": { status: 200, body: { donate: null, contact: null, announcement: null, ...extra } },
});
const DONATE = {
    bank: "Ngân hàng Mẫu",
    accountNo: "0000 1111 2222",
    holder: "NGUYEN VAN MAU",
    message: { vi: "Cảm ơn bạn", en: "" },
};

beforeEach(async () => {
    localStorage.clear();
    await i18n.changeLanguage("vi");
});

describe("trang Ủng hộ", () => {
    it("có thông tin: hiện mã QR, ngân hàng; chép số tài khoản bỏ dấu cách", async () => {
        const user = userEvent.setup();
        const writeText = vi.spyOn(navigator.clipboard, "writeText");
        mockApi(site({ donate: { ...DONATE, qr: { id: "qr1", width: 600, height: 600, lqip: "" } } }));
        renderApp("/donate");
        expect(await screen.findByRole("img", { name: "Mã QR chuyển khoản" })).toHaveAttribute("src", "/media/qr1/lg");
        for (const text of ["Ngân hàng Mẫu", "0000 1111 2222", "NGUYEN VAN MAU", "Cảm ơn bạn"]) {
            expect(screen.getByText(text)).toBeInTheDocument();
        }
        await user.click(screen.getByRole("button", { name: "Chép số tài khoản" }));
        expect(await screen.findByText("Đã chép số tài khoản.")).toBeInTheDocument();
        expect(writeText).toHaveBeenCalledWith("000011112222");
    });

    it("chưa đặt gì: nói rõ là chưa nhận ủng hộ", async () => {
        mockApi();
        renderApp("/donate");
        expect(await screen.findByText(/hiện chưa nhận ủng hộ/)).toBeInTheDocument();
    });
});

describe("thông báo chung và liên hệ", () => {
    it("đóng rồi thì không hiện lại; nội dung mới thì hiện lại", async () => {
        const user = userEvent.setup();
        mockApi(site({ announcement: { vi: "Bảo trì lúc 22h", en: "" }, contact: "mailto:hello@example.com" }));
        renderApp("/");
        const bar = await screen.findByRole("complementary", { name: "Thông báo" });
        expect(bar).toHaveTextContent("Bảo trì lúc 22h");
        expect(screen.getByRole("link", { name: "Liên hệ" })).toHaveAttribute("href", "mailto:hello@example.com");
        await user.click(within(bar).getByRole("button", { name: "Đóng thông báo" }));
        expect(screen.queryByRole("complementary", { name: "Thông báo" })).not.toBeInTheDocument();

        renderApp("/rules");
        await screen.findAllByRole("link", { name: "Liên hệ" });
        expect(screen.queryByText("Bảo trì lúc 22h")).not.toBeInTheDocument();

        mockApi(site({ announcement: { vi: "Đã xong", en: "" } }));
        renderApp("/rules");
        expect(await screen.findByText("Đã xong")).toBeInTheDocument();
    });
});

describe("trang Quản trị", () => {
    const settings: AdminSettings = { ...DEFAULT_SITE_SETTINGS, donateQr: null };
    const asAdmin = {
        "GET /api/me": { status: 200, body: makeMe({ role: "ADMIN" }) },
        "GET /api/admin/settings": { status: 200, body: settings },
        "PATCH /api/admin/settings": ({ body }: { body: unknown }) => ({ status: 200, body: { ...settings, ...(body as object) } }),
    };

    it("người thường thấy trang 404, không gọi API quản trị, không có mục trong menu", async () => {
        const user = userEvent.setup();
        const calls = mockApi({ "GET /api/me": { status: 200, body: makeMe() } });
        renderApp("/admin");
        expect(await screen.findByRole("heading", { level: 1, name: i18n.t("notFound.title") }, SLOW)).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: /Tài khoản của/ }));
        expect(screen.queryByRole("link", { name: "Quản trị" })).not.toBeInTheDocument();
        expect(calls.some(({ path }) => path.startsWith("/api/admin"))).toBe(false);
    });

    it("mỗi mục lưu riêng, chỉ gửi phần của mình", async () => {
        const user = userEvent.setup();
        const calls = mockApi(asAdmin);
        renderApp("/admin");
        await user.type(await screen.findByLabelText("Số tài khoản", undefined, SLOW), "123456 ");
        await user.type(screen.getByLabelText(/^Email hoặc link/), "https://example.com/lien-he");
        const contact = screen.getByRole("heading", { name: "Liên hệ" }).closest("section")!;
        await user.click(within(contact).getByRole("button", { name: "Lưu" }));
        expect(await within(contact).findByText("Đã lưu")).toBeInTheDocument();
        expect(calls.filter(({ method }) => method === "PATCH").map(({ body }) => body)).toEqual([
            { contact: "https://example.com/lien-he" },
        ]);
        // Mục kia đang gõ dở thì còn nguyên
        expect(screen.getByLabelText("Số tài khoản")).toHaveValue("123456 ");
    });

    it("dữ liệu sai thì khoá nút và nói vì sao", async () => {
        const user = userEvent.setup();
        mockApi(asAdmin);
        renderApp("/admin");
        const sectionOf = (name: string) => screen.getByRole("heading", { name }).closest("section")!;
        await user.type(await screen.findByLabelText(/^Email hoặc link/, undefined, SLOW), "javascript:alert(1)");
        expect(within(sectionOf("Liên hệ")).getByText(/Cần một địa chỉ email/)).toBeInTheDocument();
        expect(within(sectionOf("Liên hệ")).getByRole("button", { name: "Lưu" })).toBeDisabled();

        await user.click(screen.getByRole("checkbox", { name: "Đang hiện thông báo" }));
        expect(within(sectionOf("Thông báo chung")).getByText(/Cần có nội dung tiếng Việt/)).toBeInTheDocument();

        const quota = screen.getByLabelText(/^Dung lượng ảnh/);
        await user.clear(quota);
        await user.type(quota, "5");
        expect(within(sectionOf("Dung lượng")).getByText("Nhập số nguyên từ 10 tới 10000.")).toBeInTheDocument();
    });

    it("tải mã QR lên rồi gỡ, gỡ thì hỏi lại", async () => {
        const user = userEvent.setup();
        const qr = { id: "qr1", width: 600, height: 600, lqip: "" };
        const calls = mockApi({
            ...asAdmin,
            "PUT /api/admin/donate-qr": { status: 200, body: { ...settings, donateQr: qr } },
            "DELETE /api/admin/donate-qr": { status: 200, body: settings },
        });
        renderApp("/admin");
        const file = new File(["x"], "qr.png", { type: "image/png" });
        await user.upload(await screen.findByLabelText("Chọn ảnh mã QR", undefined, SLOW), file);
        expect(await screen.findByRole("img", { name: "Mã QR chuyển khoản" })).toHaveAttribute("src", "/media/qr1/md");
        await user.click(screen.getByRole("button", { name: "Gỡ mã QR" }));
        await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Gỡ mã QR" }));
        await waitFor(() => expect(screen.queryByRole("img", { name: "Mã QR chuyển khoản" })).not.toBeInTheDocument());
        expect(calls.filter(({ path }) => path === "/api/admin/donate-qr").map(({ method }) => method)).toEqual(["PUT", "DELETE"]);
    });
});
