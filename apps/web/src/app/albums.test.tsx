import type { Album, AlbumDetail, MemoryCard } from "@memory/shared";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import i18n from "../i18n";
import { popupDrafts } from "../lib/drafts";
import { makeMe, mockApi } from "../test/api.mock";
import { AppProviders } from "./providers";
import { routes } from "./routes";

const SLOW = { timeout: 15_000 };

type Entry = string | { pathname: string; state: unknown };
function renderApp(entry: Entry) {
    const router = createMemoryRouter(routes, { initialEntries: [entry] });
    render(
        <AppProviders>
            <RouterProvider router={router} />
        </AppProviders>,
    );
    return router;
}

const makeCard = (id: string, title: string | null): MemoryCard => ({
    id,
    title,
    category: "TRAVEL",
    memoryDate: "2024-07-15",
    isFavorite: false,
    thumbnail: { id: `photo-${id}`, width: 1200, height: 1500, lqip: "data:image/webp;base64,AA==" },
    frame: null,
    createdAt: "2026-12-26T00:00:00.000Z",
    deletedAt: null,
});
const ONE = makeCard("m1", "Hồ Xuân Hương");
const TWO = makeCard("m2", "Đồi chè");

const makeAlbum = (overrides: Partial<Album> = {}): Album => ({
    id: "a1",
    title: "Đà Lạt 2024",
    description: null,
    count: 2,
    cover: ONE,
    updatedAt: "2026-12-27T00:00:00.000Z",
    ...overrides,
});
const makeDetail = (overrides: Partial<AlbumDetail> = {}): AlbumDetail => ({ ...makeAlbum(), items: [ONE, TWO], ...overrides });

const base = {
    "GET /api/me": { status: 200, body: makeMe() },
    "GET /api/memories": { status: 200, body: { items: [ONE, TWO], nextCursor: null } },
    "GET /api/memories/years": { status: 200, body: { years: [2024] } },
    "GET /api/memories/on-this-day": { status: 200, body: { items: [] } },
    "GET /api/albums": { status: 200, body: { items: [makeAlbum()] } },
    "GET /api/albums/a1": { status: 200, body: makeDetail() },
};

beforeEach(async () => {
    popupDrafts.clear();
    await i18n.changeLanguage("vi");
});

describe("danh sách album", () => {
    it("hiện tên, số kỷ niệm; album trống ghi rõ là chưa có kỷ niệm", async () => {
        mockApi({
            ...base,
            "GET /api/albums": {
                status: 200,
                body: { items: [makeAlbum(), makeAlbum({ id: "a2", title: "Trống", count: 0, cover: null })] },
            },
        });
        renderApp("/albums");
        const card = (await screen.findByRole("link", { name: "Đà Lạt 2024" }, SLOW)).closest("article")!;
        expect(card).toHaveTextContent("2 kỷ niệm");
        expect(within(card).getByRole("link")).toHaveAttribute("href", "/albums/a1");
        expect(screen.getByText("Chưa có kỷ niệm")).toBeInTheDocument();
    });

    it("tạo album: lỡ tay bấm ra ngoài thì mở lại vẫn còn chữ đang gõ, tạo xong thì mở album", async () => {
        const user = userEvent.setup();
        const calls = mockApi({
            ...base,
            "GET /api/albums": { status: 200, body: { items: [] } },
            "POST /api/albums": { status: 201, body: makeDetail({ title: "Hà Giang", count: 0, items: [], cover: null }) },
        });
        const router = renderApp("/albums");
        await user.click(await screen.findByRole("button", { name: "Tạo album" }));
        await user.type(screen.getByLabelText("Tên album"), "Hà Giang");
        const dialog = screen.getByRole("dialog", { name: "Tạo album" });
        fireEvent.pointerDown(dialog);
        fireEvent.click(dialog);
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Tạo album" }));
        expect(screen.getByLabelText("Tên album")).toHaveValue("Hà Giang");
        await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Tạo album" }));
        await waitFor(() => expect(router.state.location.pathname).toBe("/albums/a1"));
        expect(calls.find(call => call.method === "POST")?.body).toEqual({ title: "Hà Giang", description: "" });
        expect(popupDrafts.size).toBe(0);
    });
});

describe("trang album", () => {
    it("mở kỷ niệm từ album thì có đường về album", async () => {
        const user = userEvent.setup();
        mockApi({
            ...base,
            "GET /api/memories/m2": { status: 200, body: { ...TWO, tags: [], contentHtml: "", updatedAt: TWO.createdAt } },
        });
        renderApp("/albums/a1");
        await user.click(await screen.findByRole("link", { name: "Đồi chè" }, SLOW));
        expect(await screen.findByRole("link", { name: "Về album “Đà Lạt 2024”" }, SLOW)).toHaveAttribute("href", "/albums/a1");
    });

    it("album không có (hoặc của người khác) → trang không tìm thấy", async () => {
        mockApi({ ...base, "GET /api/albums/a1": { status: 404, body: { code: "NOT_FOUND" } } });
        renderApp("/albums/a1");
        expect(await screen.findByRole("heading", { name: "Không tìm thấy trang" }, SLOW)).toBeInTheDocument();
    });

    it("sửa tên; bấm Huỷ thì bỏ hẳn chữ đang gõ", async () => {
        const user = userEvent.setup();
        const calls = mockApi({ ...base, "PATCH /api/albums/a1": { status: 200, body: makeDetail({ title: "Đà Lạt mưa" }) } });
        renderApp("/albums/a1");
        const open = () => user.click(screen.getByRole("button", { name: "Sửa album" }));
        await screen.findByRole("heading", { level: 1, name: "Đà Lạt 2024" }, SLOW);
        await open();
        await user.type(screen.getByLabelText("Tên album"), "xx");
        await user.click(screen.getByRole("button", { name: "Huỷ" }));
        await open();
        const name = screen.getByLabelText("Tên album");
        expect(name).toHaveValue("Đà Lạt 2024");
        await user.clear(name);
        await user.type(name, "Đà Lạt mưa");
        await user.click(screen.getByRole("button", { name: "Lưu" }));
        expect(await screen.findByRole("heading", { level: 1, name: "Đà Lạt mưa" })).toBeInTheDocument();
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        // Chỉ gửi phần đã sửa: mô tả vừa đổi ở máy khác không bị ghi đè
        expect(calls.find(call => call.method === "PATCH")?.body).toEqual({ title: "Đà Lạt mưa" });
    });

    it("xoá album: hỏi lại và nói rõ kỷ niệm vẫn còn", async () => {
        const user = userEvent.setup();
        const calls = mockApi({ ...base, "DELETE /api/albums/a1": { status: 204 } });
        const router = renderApp("/albums/a1");
        await user.click(await screen.findByRole("button", { name: "Xoá album" }, SLOW));
        const dialog = screen.getByRole("alertdialog");
        expect(dialog).toHaveTextContent("vẫn còn trên Tường");
        expect(calls.some(call => call.method === "DELETE")).toBe(false);
        await user.click(within(dialog).getByRole("button", { name: "Xoá album" }));
        await waitFor(() => expect(router.state.location.pathname).toBe("/albums"));
    });

    it("chế độ sắp xếp: đặt bìa và bỏ khỏi album", async () => {
        const user = userEvent.setup();
        let album = makeDetail();
        const calls = mockApi({
            ...base,
            "GET /api/albums/a1": () => ({ status: 200, body: album }),
            "PATCH /api/albums/a1": () => {
                album = makeDetail({ cover: TWO });
                return { status: 200, body: album };
            },
            "DELETE /api/albums/a1/items": () => {
                album = makeDetail({ items: [TWO], count: 1, cover: TWO });
                return { status: 204 };
            },
        });
        renderApp("/albums/a1");
        await user.click(await screen.findByRole("button", { name: "Sắp xếp" }, SLOW));
        await user.click(screen.getByRole("button", { name: "Đặt Đồi chè làm ảnh bìa" }));
        expect(await screen.findByRole("button", { name: "Đặt Hồ Xuân Hương làm ảnh bìa" })).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Bỏ Hồ Xuân Hương khỏi album" }));
        await waitFor(() => expect(screen.queryByText("Hồ Xuân Hương")).not.toBeInTheDocument());
        expect(calls.find(call => call.method === "PATCH")?.body).toEqual({ coverMemoryId: "m2" });
        expect(calls.find(call => call.method === "DELETE")?.body).toEqual({ memoryIds: ["m1"] });
    });
});

describe("thêm vào album", () => {
    it("từ Tường: chọn nhiều rồi bấm tên album", async () => {
        const user = userEvent.setup();
        const calls = mockApi({ ...base, "POST /api/albums/a1/items": { status: 200, body: { added: 1 } } });
        renderApp("/wall");
        await user.click(await screen.findByRole("button", { name: "Chọn nhiều" }));
        await user.click(screen.getByRole("button", { name: "Chọn hết đang hiện" }));
        await user.click(screen.getByRole("button", { name: "Thêm vào album" }));
        const dialog = screen.getByRole("dialog", { name: "Thêm 2 kỷ niệm vào album" });
        await user.click(await within(dialog).findByRole("button", { name: /Đà Lạt 2024/ }));
        expect(await screen.findByText(/Đã thêm 1 kỷ niệm vào album “Đà Lạt 2024”/)).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "Mở album" })).toHaveAttribute("href", "/albums/a1");
        expect(calls.find(call => call.method === "POST")?.body).toEqual({ memoryIds: ["m1", "m2"] });
        expect(screen.getByRole("button", { name: "Chọn nhiều" })).toHaveFocus();
    });

    it("từ trang chi tiết: tạo album mới kèm kỷ niệm; đóng nhầm thì tên đang gõ còn nguyên", async () => {
        const user = userEvent.setup();
        const calls = mockApi({
            ...base,
            "GET /api/memories/m1": { status: 200, body: { ...ONE, tags: [], contentHtml: "", updatedAt: ONE.createdAt } },
            "POST /api/albums": { status: 201, body: makeDetail({ id: "a9", title: "Mùa hè", count: 1, items: [ONE] }) },
        });
        renderApp("/m/m1");
        await user.click(await screen.findByRole("button", { name: "Thêm vào album" }, SLOW));
        await user.type(screen.getByLabelText("Album mới"), "Mùa hè");
        await user.click(screen.getByRole("button", { name: "Đóng" }));
        await user.click(screen.getByRole("button", { name: "Thêm vào album" }));
        expect(screen.getByLabelText("Album mới")).toHaveValue("Mùa hè");
        await user.click(screen.getByRole("button", { name: "Tạo và thêm" }));
        expect(await screen.findByRole("link", { name: "Mở album" })).toHaveAttribute("href", "/albums/a9");
        expect(calls.find(call => call.method === "POST")?.body).toEqual({ title: "Mùa hè", memoryIds: ["m1"] });
    });

    it("từ album sang Tường: vào thẳng chế độ chọn, một nút là thêm; xong thì Tường trở lại bình thường", async () => {
        const user = userEvent.setup();
        const calls = mockApi({ ...base, "POST /api/albums/a1/items": { status: 200, body: { added: 0 } } });
        const router = renderApp({ pathname: "/wall", state: { addTo: { id: "a1", title: "Đà Lạt 2024" } } });
        expect(await screen.findByText("Chọn những kỷ niệm muốn thêm vào album “Đà Lạt 2024”.")).toBeInTheDocument();
        await user.click(await screen.findByRole("checkbox", { name: "Chọn Đồi chè" }));
        await user.click(screen.getByRole("button", { name: "Thêm vào “Đà Lạt 2024”" }));
        expect(await screen.findByText(/đã có sẵn kỷ niệm này rồi/)).toBeInTheDocument();
        expect(calls.find(call => call.method === "POST")?.body).toEqual({ memoryIds: ["m2"] });
        expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
        expect(router.state.location.state).toBeNull();
    });

    it("album đầy: báo rõ lý do, hộp thoại vẫn mở", async () => {
        const user = userEvent.setup();
        mockApi({
            ...base,
            "GET /api/memories/m1": { status: 200, body: { ...ONE, tags: [], contentHtml: "", updatedAt: ONE.createdAt } },
            "POST /api/albums/a1/items": { status: 409, body: { code: "ALBUM_FULL" } },
        });
        renderApp("/m/m1");
        await user.click(await screen.findByRole("button", { name: "Thêm vào album" }, SLOW));
        await user.click(await screen.findByRole("button", { name: /Đà Lạt 2024/ }));
        expect(await screen.findByRole("alert")).toHaveTextContent("không đủ chỗ");
        expect(screen.getByRole("dialog")).toBeInTheDocument();
    });
});
