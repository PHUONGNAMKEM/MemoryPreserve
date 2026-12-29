import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RouteError } from "../components/layout/route.error";
import i18n from "../i18n";
import { AppProviders } from "./providers";
import { routes } from "./routes";

function renderApp(path = "/") {
    const router = createMemoryRouter(routes, { initialEntries: [path] });
    return render(
        <AppProviders>
            <RouterProvider router={router} />
        </AppProviders>,
    );
}

beforeEach(async () => {
    await i18n.changeLanguage("vi");
    localStorage.clear();
});

describe("khung ứng dụng", () => {
    it("hiện header, trang chủ và footer bằng tiếng Việt", () => {
        renderApp();

        const header = screen.getByRole("banner");
        const brand = within(header).getByRole("link", { name: "Memory" });
        expect(brand).toHaveAttribute("href", "/");
        // Logo chỉ là chữ, không kèm icon (D-026)
        expect(brand.querySelector("svg, img")).toBeNull();
        const nav = within(header).getByRole("navigation", { name: "Điều hướng chính" });
        expect(within(nav).getByRole("link", { name: "Ủng hộ" })).toHaveAttribute("href", "/donate");

        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Lưu giữ kỷ niệm, đóng khung từng khoảnh khắc");

        const footer = screen.getByRole("contentinfo");
        expect(within(footer).getByRole("link", { name: "Ủng hộ" })).toHaveAttribute("href", "/donate");
        expect(within(footer).getByRole("link", { name: "Quy tắc" })).toHaveAttribute("href", "/rules");

        expect(document.title).toBe("Lưu giữ kỷ niệm · Memory");
    });

    it("đổi vi ↔ en, cập nhật <html lang> và nhớ lựa chọn", async () => {
        const user = userEvent.setup();
        renderApp();

        await user.click(screen.getByRole("button", { name: "EN: Switch to English" }));
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Keep your memories, frame every moment");
        expect(document.documentElement.lang).toBe("en");
        expect(localStorage.getItem("memory.lang")).toBe("en");
        expect(document.title).toBe("Keep your memories · Memory");

        await user.click(screen.getByRole("button", { name: "VI: Chuyển sang tiếng Việt" }));
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Lưu giữ kỷ niệm");
        expect(document.documentElement.lang).toBe("vi");
    });

    it("đổi theme đêm ↔ sáng và giữ lựa chọn khi mở lại", async () => {
        const user = userEvent.setup();
        const { unmount } = renderApp();
        expect(document.documentElement.dataset.theme).toBe("night");

        await user.click(screen.getByRole("button", { name: "Chuyển sang giao diện sáng" }));
        expect(document.documentElement.dataset.theme).toBe("light");
        expect(localStorage.getItem("memory.theme")).toBe("light");

        unmount();
        renderApp();
        expect(document.documentElement.dataset.theme).toBe("light");
        expect(screen.getByRole("button", { name: "Chuyển sang bầu trời đêm" })).toBeInTheDocument();
    });

    it("chỉ vẽ trời sao ở theme đêm", async () => {
        const user = userEvent.setup();
        renderApp();
        expect(document.querySelector("canvas.sky")).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Chuyển sang giao diện sáng" }));
        expect(document.querySelector("canvas.sky")).not.toBeInTheDocument();
    });

    it("menu điện thoại: mở, bấm ra ngoài hoặc Esc thì đóng, chọn trang thì đóng (D-034)", async () => {
        const user = userEvent.setup();
        renderApp();
        const openMenu = () => user.click(screen.getByRole("button", { name: "Mở menu" }));
        const menu = () => screen.queryAllByRole("navigation", { name: "Điều hướng chính" })[1];

        await openMenu();
        expect(menu()).toBeInTheDocument();
        await user.click(screen.getByRole("heading", { level: 1 }));
        expect(menu()).toBeUndefined();

        await openMenu();
        await user.tab();
        expect(within(menu()!).getByRole("link", { name: "Trang chủ" })).toHaveFocus();
        await user.keyboard("{Escape}");
        expect(menu()).toBeUndefined();
        expect(screen.getByRole("button", { name: "Mở menu" })).toHaveFocus();

        await openMenu();
        await user.click(within(menu()!).getByRole("link", { name: "Ủng hộ" }));
        expect(await screen.findByRole("heading", { level: 1, name: "Ủng hộ Memory" })).toBeInTheDocument();
        expect(menu()).toBeUndefined();
    });

    it("bỏ qua giá trị theme lạ trong localStorage", () => {
        localStorage.setItem("memory.theme", "navy");
        renderApp();
        expect(document.documentElement.dataset.theme).toBe("night");
    });
});

describe("các trang", () => {
    it.each([
        ["/donate", "Ủng hộ Memory"],
        ["/rules", "Quy tắc sử dụng"],
        ["/privacy", "Chính sách quyền riêng tư"],
        ["/terms", "Điều khoản sử dụng"],
        ["/data-deletion", "Xoá dữ liệu"],
    ])("%s có tiêu đề “%s”", async (path, title) => {
        renderApp(path);
        expect(await screen.findByRole("heading", { level: 1, name: title }, { timeout: 15_000 })).toBeInTheDocument();
        // Không còn chỗ trống chưa điền số
        expect(document.body.textContent).not.toMatch(/{{|undefined/);
        expect(document.title).toBe(`${title} · Memory`);
    });

    it("khách thử đổi khung ở trang chủ", async () => {
        const user = userEvent.setup();
        renderApp();
        expect(screen.getByRole("img", { name: "Ảnh mẫu trong khung Ảnh lấy liền" })).toBeInTheDocument();
        await user.click(screen.getByRole("radio", { name: "Phim 35mm" }));
        const photo = screen.getByRole("img", { name: "Ảnh mẫu trong khung Phim 35mm" });
        expect(photo.closest(".mf")).toHaveAttribute("data-border", "film");
        const before = photo.getAttribute("src");
        await user.click(screen.getByRole("radio", { name: "Bài học" }));
        expect(screen.getByRole("img", { name: "Ảnh mẫu trong khung Phim 35mm" }).getAttribute("src")).not.toBe(before);
    });

    it("đường dẫn lạ hiện trang 404 có link về trang chủ", () => {
        renderApp("/khong-ton-tai");
        expect(screen.getByRole("heading", { level: 1, name: "Không tìm thấy trang" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Về trang chủ" })).toHaveAttribute("href", "/");
    });

    it("route ném lỗi thì hiện trang báo lỗi thay vì trắng trang", () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        function Boom(): never {
            throw new Error("boom");
        }
        const router = createMemoryRouter([{ path: "/", element: <Boom />, errorElement: <RouteError /> }]);
        render(
            <AppProviders>
                <RouterProvider router={router} />
            </AppProviders>,
        );
        expect(screen.getByRole("heading", { level: 1, name: "Đã có lỗi xảy ra" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Tải lại trang" })).toBeInTheDocument();
    });
});
