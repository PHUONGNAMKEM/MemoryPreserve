import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import i18n from "../i18n";
import { makeMe, mockApi } from "../test/api.mock";
import { AppProviders } from "./providers";
import { routes } from "./routes";

function renderApp(path = "/") {
    const router = createMemoryRouter(routes, { initialEntries: [path] });
    render(
        <AppProviders>
            <RouterProvider router={router} />
        </AppProviders>,
    );
    return router;
}

beforeEach(async () => {
    await i18n.changeLanguage("vi");
});

describe("header theo trạng thái đăng nhập", () => {
    it("chưa đăng nhập: hiện link Đăng nhập", async () => {
        renderApp();
        const header = screen.getByRole("banner");
        expect(await within(header).findByRole("link", { name: "Đăng nhập" })).toHaveAttribute("href", "/login");
    });

    it("đã đăng nhập: chữ cái đầu của tên, menu có Cài đặt và Đăng xuất", async () => {
        const user = userEvent.setup();
        const calls = mockApi({
            "GET /api/me": { status: 200, body: makeMe() },
            "POST /api/auth/logout": { status: 204 },
        });
        renderApp();

        const avatar = await screen.findByRole("button", { name: "Tài khoản của Đạt Nguyễn" });
        expect(avatar).toHaveTextContent("Đ");
        await user.click(avatar);
        expect(screen.getByRole("link", { name: "Cài đặt" })).toHaveAttribute("href", "/settings");

        await user.click(screen.getByRole("button", { name: "Đăng xuất" }));
        expect(calls.some(call => call.method === "POST" && call.path === "/api/auth/logout")).toBe(true);
        expect(await screen.findByRole("link", { name: "Đăng nhập" })).toBeInTheDocument();
    });

    it("áp ngôn ngữ và theme đã lưu trong tài khoản khi đăng nhập", async () => {
        mockApi({ "GET /api/me": { status: 200, body: makeMe({ locale: "en", theme: "light" }) } });
        renderApp();
        expect(await screen.findByRole("heading", { level: 1, name: "Keep your memories, frame every moment" })).toBeInTheDocument();
        expect(document.documentElement.dataset.theme).toBe("light");
    });
});

describe("trang đăng nhập", () => {
    it("vào trang cần đăng nhập thì chuyển tới /login, nút nhà cung cấp mang theo đường quay lại", async () => {
        const router = renderApp("/settings");
        expect(await screen.findByRole("heading", { level: 1, name: "Đăng nhập" })).toBeInTheDocument();
        expect(router.state.location.pathname).toBe("/login");
        expect(router.state.location.search).toBe("?redirect=%2Fsettings");

        const google = await screen.findByRole("link", { name: "Tiếp tục với Google" });
        expect(google).toHaveAttribute("href", "/api/auth/google/start?redirect=%2Fsettings");
        expect(screen.getByRole("link", { name: "Tiếp tục với GitHub" })).toHaveAttribute(
            "href",
            "/api/auth/github/start?redirect=%2Fsettings",
        );
        // Không có form dev-login khi API không ở chế độ development
        expect(screen.queryByText(/chỉ có ở máy dev/)).not.toBeInTheDocument();
    });

    it("redirect ra ngoài bị bỏ, quay về /", async () => {
        renderApp("/login?redirect=https%3A%2F%2Fevil.example");
        expect(await screen.findByRole("link", { name: "Tiếp tục với Google" })).toHaveAttribute(
            "href",
            "/api/auth/google/start?redirect=%2F",
        );
    });

    it.each([
        ["banned", "Tài khoản này đã bị khoá."],
        ["cancelled", "Bạn đã huỷ đăng nhập."],
    ])("hiện lỗi %s", async (code, message) => {
        renderApp(`/login?error=${code}`);
        expect(await screen.findByRole("alert")).toHaveTextContent(message);
    });

    it("chỉ hiện provider đang bật", async () => {
        mockApi({ "GET /api/auth/providers": { status: 200, body: { providers: ["github"], devLogin: false } } });
        renderApp("/login");
        expect(await screen.findByRole("link", { name: "Tiếp tục với GitHub" })).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: "Tiếp tục với Google" })).not.toBeInTheDocument();
    });

    it("dev-login (chỉ khi API bật) đăng nhập rồi quay về trang cần đến", async () => {
        const user = userEvent.setup();
        let signedIn = false;
        mockApi({
            "GET /api/auth/providers": { status: 200, body: { providers: [], devLogin: true } },
            "GET /api/me": () => (signedIn ? { status: 200, body: makeMe() } : { status: 401, body: { code: "UNAUTHORIZED" } }),
            "POST /api/auth/dev-login": () => {
                signedIn = true;
                return { status: 204 };
            },
        });
        const router = renderApp("/login?redirect=%2Fsettings");
        await user.click(await screen.findByRole("button", { name: "Đăng nhập" }));
        expect(await screen.findByRole("heading", { level: 1, name: "Cài đặt" })).toBeInTheDocument();
        expect(router.state.location.pathname).toBe("/settings");
    });
});

describe("trang Cài đặt", () => {
    it("đổi ngôn ngữ: áp ngay và lưu vào tài khoản", async () => {
        const user = userEvent.setup();
        const calls = mockApi({
            "GET /api/me": { status: 200, body: makeMe() },
            "PATCH /api/me": ({ body }) => ({ status: 200, body: makeMe(body as object) }),
        });
        renderApp("/settings");
        await user.click(await screen.findByRole("radio", { name: "English" }));
        expect(await screen.findByRole("heading", { level: 1, name: "Settings" })).toBeInTheDocument();
        expect(calls.find(call => call.method === "PATCH")?.body).toEqual({ locale: "en" });
    });

    it("đổi tên hiển thị", async () => {
        const user = userEvent.setup();
        const calls = mockApi({
            "GET /api/me": { status: 200, body: makeMe() },
            "PATCH /api/me": ({ body }) => ({ status: 200, body: makeMe(body as object) }),
        });
        renderApp("/settings");
        const input = await screen.findByLabelText("Tên hiển thị");
        await user.clear(input);
        await user.type(input, "Nam");
        await user.click(screen.getByRole("button", { name: "Lưu" }));
        expect(await screen.findByText("Đã lưu")).toBeInTheDocument();
        expect(calls.find(call => call.method === "PATCH")?.body).toEqual({ displayName: "Nam" });
    });

    it("chỉ còn một tài khoản thì không gỡ được; provider chưa liên kết có nút Liên kết", async () => {
        mockApi({ "GET /api/me": { status: 200, body: makeMe() } });
        renderApp("/settings");
        expect(await screen.findByRole("button", { name: "Gỡ liên kết" })).toBeDisabled();
        expect(screen.getByRole("link", { name: "Liên kết" })).toHaveAttribute(
            "href",
            "/api/auth/github/start?redirect=%2Fsettings&mode=link",
        );
    });

    it("thông báo kết quả liên kết từ query", async () => {
        mockApi({ "GET /api/me": { status: 200, body: makeMe() } });
        renderApp("/settings?error=account_in_use");
        expect(await screen.findByRole("alert")).toHaveTextContent("đã gắn với một người dùng Memory khác");
    });

    it("xoá tài khoản phải gõ đúng chữ xác nhận, xong thì về trang chủ ở trạng thái chưa đăng nhập", async () => {
        const user = userEvent.setup();
        const calls = mockApi({
            "GET /api/me": { status: 200, body: makeMe() },
            "DELETE /api/me": { status: 204 },
        });
        const router = renderApp("/settings");
        const submit = await screen.findByRole("button", { name: "Xoá vĩnh viễn" });
        expect(submit).toBeDisabled();

        await user.type(screen.getByLabelText("Gõ XOA để xác nhận"), "xoa");
        expect(submit).toBeEnabled();
        await user.click(submit);

        await waitFor(() => expect(router.state.location.pathname).toBe("/"));
        expect(calls.find(call => call.method === "DELETE")?.body).toEqual({ confirm: "DELETE" });
        expect(await screen.findByRole("link", { name: "Đăng nhập" })).toBeInTheDocument();
    });
});
