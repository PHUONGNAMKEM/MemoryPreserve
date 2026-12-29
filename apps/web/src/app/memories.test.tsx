import { LIMITS, type MemoryCard, type MemoryDetail } from "@memory/shared";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import i18n from "../i18n";
import { localToday } from "../lib/date";
import { DRAFT_PREFIX } from "../lib/drafts";
import { makeMe, mockApi } from "../test/api.mock";
import { AppProviders } from "./providers";
import { routes } from "./routes";

/** Trang tải lười và trình soạn thảo cần thêm thời gian ở lần đầu */
const SLOW = { timeout: 15_000 };

function renderApp(path: string) {
    const router = createMemoryRouter(routes, { initialEntries: [path] });
    render(
        <AppProviders>
            <RouterProvider router={router} />
        </AppProviders>,
    );
    return router;
}

function makeCard(overrides: Partial<MemoryCard> = {}): MemoryCard {
    const id = overrides.id ?? "m1";
    return {
        id,
        title: "Đà Lạt mùa mưa",
        category: "TRAVEL",
        memoryDate: "2024-07-15",
        isFavorite: false,
        thumbnail: { id: `photo-${id}`, width: 1200, height: 1500, lqip: "data:image/webp;base64,AA==" },
        frame: null,
        createdAt: "2026-12-26T00:00:00.000Z",
        deletedAt: null,
        ...overrides,
    };
}

const makeDetail = (overrides: Partial<MemoryDetail> = {}): MemoryDetail => ({
    ...makeCard(overrides),
    tags: ["Đà Lạt", "bạn bè"],
    contentHtml: "<p>Mưa cả tuần mà vui.</p>",
    updatedAt: "2026-12-26T00:00:00.000Z",
    ...overrides,
});

const signedIn = { "GET /api/me": { status: 200, body: makeMe() } };
const emptyWall = {
    ...signedIn,
    "GET /api/memories": { status: 200, body: { items: [], nextCursor: null } },
    "GET /api/memories/years": { status: 200, body: { years: [] } },
    "GET /api/memories/on-this-day": { status: 200, body: { items: [] } },
};
const page = (items: MemoryCard[], nextCursor: string | null = null) => ({ status: 200, body: { items, nextCursor } });

beforeEach(async () => {
    await i18n.changeLanguage("vi");
});

describe("Tường", () => {
    it("chưa đăng nhập thì chuyển tới trang đăng nhập", async () => {
        const router = renderApp("/wall");
        await screen.findByRole("heading", { level: 1, name: "Đăng nhập" });
        expect(router.state.location.search).toBe("?redirect=%2Fwall");
    });

    it("chưa có kỷ niệm: mời thêm kỷ niệm đầu tiên, không hiện bộ lọc", async () => {
        mockApi(emptyWall);
        renderApp("/wall");
        expect(await screen.findByRole("link", { name: "Thêm kỷ niệm đầu tiên" }, SLOW)).toHaveAttribute("href", "/memories/new");
        expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    });

    it("hiện thẻ có link, danh mục, ngày; kỷ niệm không tên ghi rõ là chưa đặt tên", async () => {
        mockApi({ ...emptyWall, "GET /api/memories": page([makeCard(), makeCard({ id: "m2", title: null })]) });
        renderApp("/wall");
        const card = (await screen.findByRole("heading", { name: "Đà Lạt mùa mưa" })).closest("article")!;
        expect(within(card).getByRole("link")).toHaveAttribute("href", "/m/m1");
        expect(within(card).getByText(/Du lịch/)).toHaveTextContent("15/7/2024");
        expect(screen.getByRole("heading", { name: "Chưa đặt tên" })).toBeInTheDocument();
    });

    it("ảnh dưới màn hình chờ ảnh đầu trang xong mới tải, kể cả khi ảnh đầu bị hỏng", async () => {
        const cards = Array.from({ length: 6 }, (_, index) => makeCard({ id: `m${index}`, title: `Ảnh ${index}` }));
        mockApi({ ...emptyWall, "GET /api/memories": page(cards) });
        renderApp("/wall");
        await screen.findByRole("link", { name: "Ảnh 5" }, SLOW);
        const photos = [...document.querySelectorAll<HTMLImageElement>(".mf-photo img")];
        const loading = () => photos.map(photo => photo.hasAttribute("src"));
        expect(loading()).toEqual([true, true, false, false, false, false]);
        fireEvent.error(photos[1]!);
        expect(loading()).toEqual([true, true, true, true, true, true]);
    });

    it("lọc theo danh mục và yêu thích: ghi vào địa chỉ trang và gửi lên API", async () => {
        const user = userEvent.setup();
        const calls = mockApi({ ...emptyWall, "GET /api/memories": page([makeCard()]) });
        const router = renderApp("/wall");
        await user.selectOptions(await screen.findByLabelText("Danh mục"), "TRAVEL");
        await user.click(screen.getByRole("button", { name: "Yêu thích" }));
        expect(router.state.location.search).toBe("?category=TRAVEL&favorite=1");
        await waitFor(() => expect(calls.filter(call => call.path === "/api/memories").at(-1)?.search).toBe("category=TRAVEL&favorite=1"));
    });

    it("gõ tìm kiếm: chờ ngừng gõ mới gọi API, ô nhập không mất tiêu điểm; xoá bộ lọc thì ô trống lại", async () => {
        const user = userEvent.setup();
        const calls = mockApi({
            ...emptyWall,
            "GET /api/memories": ({ search }) => page(search.has("q") ? [] : [makeCard()]),
        });
        renderApp("/wall");
        const box = await screen.findByRole("searchbox", { name: "Tìm kỷ niệm" });
        await user.type(box, "nha trang");
        expect(await screen.findByText("Không có kỷ niệm nào khớp.")).toBeInTheDocument();
        expect(calls.filter(call => call.search.includes("q="))).toHaveLength(1);
        expect(box).toHaveFocus();
        expect(box).toHaveValue("nha trang");

        await user.click(screen.getByRole("button", { name: "Xoá bộ lọc" }));
        expect(await screen.findByRole("heading", { name: "Đà Lạt mùa mưa" })).toBeInTheDocument();
        expect(screen.getByRole("searchbox")).toHaveValue("");
    });

    it("xem thêm: nối trang sau; trang sau lỗi thì vẫn giữ các thẻ đã có và cho thử lại", async () => {
        const user = userEvent.setup();
        let fail = true;
        mockApi({
            ...emptyWall,
            "GET /api/memories": ({ search }) => {
                if (!search.has("cursor")) return page([makeCard()], "next");
                return fail ? { status: 400, body: { code: "BAD_CURSOR" } } : page([makeCard({ id: "m2", title: "Laptop đầu tiên" })]);
            },
        });
        renderApp("/wall");
        await user.click(await screen.findByRole("button", { name: "Xem thêm" }));
        expect(await screen.findByRole("alert", undefined, SLOW)).toHaveTextContent("Có lỗi xảy ra");
        expect(screen.getByRole("heading", { name: "Đà Lạt mùa mưa" })).toBeInTheDocument();

        fail = false;
        await user.click(screen.getByRole("button", { name: "Xem thêm" }));
        expect(await screen.findByRole("heading", { name: "Laptop đầu tiên" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Xem thêm" })).not.toBeInTheDocument();
    }, 20_000);

    it("bấm tim: đổi ngay và gửi lên API; API lỗi thì trả về như cũ", async () => {
        const user = userEvent.setup();
        let fail = false;
        let isFavorite = false;
        const calls = mockApi({
            ...emptyWall,
            "GET /api/memories": () => page([makeCard({ isFavorite })]),
            "PATCH /api/memories/m1": ({ body }) => {
                if (fail) return { status: 400, body: { code: "BAD_INPUT" } };
                isFavorite = (body as { isFavorite: boolean }).isFavorite;
                return { status: 200, body: makeDetail({ isFavorite }) };
            },
        });
        renderApp("/wall");
        await user.click(await screen.findByRole("button", { name: "Đánh dấu yêu thích" }));
        const active = await screen.findByRole("button", { name: "Bỏ yêu thích" });
        expect(active).toHaveAttribute("aria-pressed", "true");
        expect(calls.find(call => call.method === "PATCH")?.body).toEqual({ isFavorite: true });

        fail = true;
        await user.click(active);
        await waitFor(() => expect(calls.filter(call => call.method === "PATCH")).toHaveLength(2));
        expect(await screen.findByRole("button", { name: "Bỏ yêu thích" })).toBeInTheDocument();
    });

    it("chọn nhiều: đổi khung một lượt cho đúng các thẻ đã chọn; có thẻ vừa bị xoá ở nơi khác thì bỏ nó ra", async () => {
        const user = userEvent.setup();
        let cards = [makeCard(), makeCard({ id: "m2", title: "Laptop" }), makeCard({ id: "m3", title: "Bài học" })];
        const calls = mockApi({
            ...emptyWall,
            "GET /api/memories": () => page(cards),
            "PATCH /api/memories/frame": ({ body }) => {
                if (!(body as { ids: string[] }).ids.includes("m2")) return { status: 204 };
                cards = cards.filter(({ id }) => id !== "m2");
                return { status: 404, body: { code: "NOT_FOUND" } };
            },
        });
        renderApp("/wall");
        await user.click(await screen.findByRole("button", { name: "Chọn nhiều" }));
        expect(screen.queryByRole("link", { name: "Laptop" })).not.toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Đổi khung" })).toBeDisabled();
        await user.click(screen.getByRole("button", { name: "Chọn hết đang hiện" }));
        await user.click(screen.getByRole("checkbox", { name: "Chọn Bài học" }));
        expect(screen.getByText("Đã chọn 2 kỷ niệm")).toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Đổi khung" }));
        const dialog = await screen.findByRole("dialog", undefined, SLOW);
        await user.click(within(dialog).getByRole("radio", { name: "Tem thư" }));
        await user.click(within(dialog).getByRole("button", { name: "Đổi khung 2 kỷ niệm" }));
        expect(await within(dialog).findByRole("alert")).toHaveTextContent("chưa đổi khung nào");

        await user.click(await within(dialog).findByRole("button", { name: "Đổi khung 1 kỷ niệm" }));
        expect(await screen.findByText("Đã đổi khung cho 1 kỷ niệm.")).toBeInTheDocument();
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
        expect(calls.filter(call => call.method === "PATCH").at(-1)?.body).toEqual({ ids: ["m1"], frame: { v: 1, preset: "stamp" } });
    }, 20_000);

    it("Ngày này năm xưa: hiện kỷ niệm cũ, bấm Ẩn thì hết ngày mới hiện lại", async () => {
        const user = userEvent.setup();
        const lastYear = `${Number(localToday().slice(0, 4)) - 2}-01-05`;
        const calls = mockApi({
            ...emptyWall,
            "GET /api/memories": page([makeCard({ id: "m9", title: "Thẻ khác" })]),
            "GET /api/memories/on-this-day": { status: 200, body: { items: [makeCard({ memoryDate: lastYear })] } },
        });
        renderApp("/wall");
        const section = await screen.findByRole("region", { name: "Ngày này năm xưa" });
        expect(section).toHaveTextContent("2 năm trước");
        expect(calls.find(call => call.path === "/api/memories/on-this-day")?.search).toBe(`date=${localToday()}`);

        await user.click(within(section).getByRole("button", { name: "Ẩn hôm nay" }));
        expect(section).not.toBeInTheDocument();
        expect(localStorage.getItem("memory.onThisDay.hidden")).toBe(localToday());
    });
});

describe("trang chi tiết", () => {
    it("hiện nội dung đã lọc mã độc; tag dẫn tới tìm kiếm", async () => {
        mockApi({
            ...emptyWall,
            "GET /api/memories/m1": {
                status: 200,
                body: makeDetail({
                    contentHtml: `<p style="color: #e5484d">Chữ đỏ</p><img src="/media/abc/md" onerror="window.hacked = true"><script>window.hacked = true</script><a href="javascript:alert(1)">bấm</a><img src="https://evil.example/x.png?theo-doi">`,
                }),
            },
        });
        renderApp("/m/m1");
        const text = await screen.findByText("Chữ đỏ", undefined, SLOW);
        expect(text).toHaveStyle({ color: "#e5484d" });
        const content = text.closest(".rich-text")!;
        expect(content.innerHTML).not.toMatch(/script|onerror|javascript/);
        expect(screen.getByRole("link", { name: "bạn bè" })).toHaveAttribute("href", "/wall?q=b%E1%BA%A1n%20b%C3%A8");
    }, 20_000);

    it("kỷ niệm không có hoặc của người khác: trang không tìm thấy", async () => {
        mockApi(signedIn);
        renderApp("/m/khong-co");
        expect(await screen.findByRole("heading", { name: "Không tìm thấy trang" }, SLOW)).toBeInTheDocument();
    });

    it("đổi khung: chỉ gửi khung; lỗi thì giữ hộp thoại kèm lý do", async () => {
        const user = userEvent.setup();
        let gone = true;
        const calls = mockApi({
            ...emptyWall,
            "GET /api/memories/m1": { status: 200, body: makeDetail() },
            "PATCH /api/memories/m1": ({ body }) =>
                gone
                    ? { status: 400, body: { code: "BAD_TEXTURE" } }
                    : { status: 200, body: makeDetail({ frame: (body as Pick<MemoryDetail, "frame">).frame }) },
        });
        renderApp("/m/m1");
        await user.click(await screen.findByRole("button", { name: "Đổi khung" }, SLOW));
        const dialog = screen.getByRole("dialog", { name: "Khung kỷ niệm" });
        await user.click(within(dialog).getByRole("radio", { name: "Gỗ óc chó" }));
        await user.click(within(dialog).getByRole("button", { name: "Dùng khung này" }));
        expect(await within(dialog).findByRole("alert")).toHaveTextContent("Hoa văn này không còn nữa");

        gone = false;
        await user.click(within(dialog).getByRole("button", { name: "Dùng khung này" }));
        await waitFor(() => expect(dialog).not.toBeInTheDocument());
        expect(calls.filter(call => call.method === "PATCH").at(-1)?.body).toEqual({ frame: { v: 1, preset: "walnut" } });
        expect(document.querySelector(".mf")).toHaveAttribute("data-border", "walnut");
    }, 20_000);

    it("xoá: về Tường, bấm Hoàn tác thì khôi phục", async () => {
        const user = userEvent.setup();
        const calls = mockApi({
            ...emptyWall,
            "GET /api/memories": page([makeCard({ id: "m2", title: "Thẻ còn lại" })]),
            "GET /api/memories/m1": { status: 200, body: makeDetail() },
            "DELETE /api/memories/m1": { status: 204 },
            "POST /api/memories/m1/restore": { status: 204 },
        });
        const router = renderApp("/m/m1");
        await user.click(await screen.findByRole("button", { name: "Xoá" }, SLOW));
        expect(await screen.findByText("Đã chuyển vào thùng rác.")).toBeInTheDocument();
        expect(router.state.location.pathname).toBe("/wall");
        // Không tải lại kỷ niệm vừa xoá (sẽ là 404)
        expect(calls.filter(call => call.method === "GET" && call.path === "/api/memories/m1")).toHaveLength(1);

        await user.click(screen.getByRole("button", { name: "Hoàn tác" }));
        await waitFor(() => expect(screen.queryByText("Đã chuyển vào thùng rác.")).not.toBeInTheDocument());
        expect(calls.some(call => call.method === "POST" && call.path === "/api/memories/m1/restore")).toBe(true);
    });
});

describe("thêm và sửa kỷ niệm", () => {
    const draftKey = `${DRAFT_PREFIX}u1.new`;

    it("thiếu ảnh đại diện thì báo và không gửi", async () => {
        const user = userEvent.setup();
        const calls = mockApi(emptyWall);
        renderApp("/memories/new");
        await user.click(await screen.findByRole("button", { name: "Lưu kỷ niệm" }, SLOW));
        expect(screen.getByRole("alert")).toHaveTextContent("Kỷ niệm cần một tấm ảnh đại diện.");
        expect(calls.some(call => call.method === "POST")).toBe(false);
    });

    it("chọn file không phải ảnh đọc được thì báo ngay, không tải lên", async () => {
        const user = userEvent.setup({ applyAccept: false });
        const calls = mockApi(emptyWall);
        renderApp("/memories/new");
        await user.upload(await screen.findByLabelText("Ảnh đại diện", undefined, SLOW), new File(["x"], "a.gif", { type: "image/gif" }));
        expect(screen.getByRole("alert")).toHaveTextContent("Không đọc được ảnh này");
        expect(calls.some(call => call.path === "/api/media")).toBe(false);
    });

    it("sửa: điền sẵn dữ liệu cũ, thêm tag bằng Enter, gửi PATCH rồi mở trang chi tiết", async () => {
        const user = userEvent.setup();
        let stored = makeDetail();
        const calls = mockApi({
            ...emptyWall,
            "GET /api/memories/m1": () => ({ status: 200, body: stored }),
            "PATCH /api/memories/m1": ({ body }) => {
                stored = makeDetail({ title: (body as { title: string }).title });
                return { status: 200, body: stored };
            },
        });
        const router = renderApp("/memories/m1/edit");
        const title = await screen.findByLabelText(/^Tên kỷ niệm/, undefined, SLOW);
        expect(title).toHaveValue("Đà Lạt mùa mưa");
        expect(screen.getByLabelText("Ngày kỷ niệm")).toHaveValue("2024-07-15");
        expect(await screen.findByRole("textbox", { name: "Câu chuyện" })).toHaveTextContent("Mưa cả tuần mà vui.");

        await user.clear(title);
        await user.type(title, "Đà Lạt 2024");
        const tags = screen.getByLabelText(/^Tag/);
        await user.type(tags, "#mưa{Enter}ĐÀ LẠT{Enter}");
        await user.click(screen.getByRole("button", { name: "Bỏ tag bạn bè" }));
        await user.click(screen.getByRole("button", { name: "Lưu kỷ niệm" }));

        expect(await screen.findByRole("heading", { level: 1, name: "Đà Lạt 2024" }, SLOW)).toBeInTheDocument();
        expect(router.state.location.pathname).toBe("/m/m1");
        expect(calls.find(call => call.method === "PATCH")?.body).toEqual({
            title: "Đà Lạt 2024",
            category: "TRAVEL",
            memoryDate: "2024-07-15",
            tags: ["Đà Lạt", "mưa"],
            contentHtml: "<p>Mưa cả tuần mà vui.</p>",
            frame: null,
            thumbnailId: "photo-m1",
            baseUpdatedAt: "2026-12-26T00:00:00.000Z",
        });
        // Lưu xong thì không còn nháp
        await act(() => new Promise(resolve => setTimeout(resolve, 500)));
        expect(Object.keys(localStorage).filter(key => key.startsWith(DRAFT_PREFIX))).toEqual([]);
    }, 20_000);

    it("kỷ niệm mới mở sẵn khung mặc định; đổi khung thì nằm trong nháp", async () => {
        const user = userEvent.setup();
        mockApi({ ...emptyWall, "GET /api/me": { status: 200, body: makeMe({ defaultFrame: { v: 1, preset: "film" } }) } });
        renderApp("/memories/new");
        await user.click(await screen.findByRole("button", { name: "Đổi khung" }, SLOW));
        expect(screen.getByRole("radio", { name: "Phim 35mm" })).toBeChecked();
        await user.click(screen.getByRole("radio", { name: "Neon" }));
        await user.click(screen.getByRole("button", { name: "Dùng khung này" }));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        await waitFor(() => expect(localStorage.getItem(draftKey)).toContain('"preset":"neon"'), { timeout: 2000 });
    }, 20_000);

    it("nháp dùng hoa văn đã bị xoá: báo rõ, viền về theo mẫu, bấm Lưu lần nữa là được", async () => {
        const user = userEvent.setup();
        const frame = { v: 1, preset: "film", border: { kind: "texture", mediaId: "t".repeat(24) } } as const;
        const calls = mockApi({
            ...emptyWall,
            "GET /api/memories/m1": { status: 200, body: makeDetail({ frame }) },
            "PATCH /api/memories/m1": ({ body }) =>
                (body as Pick<MemoryDetail, "frame">).frame?.border
                    ? { status: 400, body: { code: "BAD_TEXTURE" } }
                    : { status: 200, body: makeDetail({ frame: { v: 1, preset: "film" } }) },
        });
        const router = renderApp("/memories/m1/edit");
        await user.click(await screen.findByRole("button", { name: "Lưu kỷ niệm" }, SLOW));
        expect(await screen.findByRole("alert")).toHaveTextContent("viền trở về theo mẫu");
        await user.click(screen.getByRole("button", { name: "Lưu kỷ niệm" }));
        await waitFor(() => expect(router.state.location.pathname).toBe("/m/m1"));
        expect(calls.filter(call => call.method === "PATCH").at(-1)?.body).toMatchObject({ frame: { v: 1, preset: "film" } });
    }, 20_000);

    it("bài vừa được sửa ở máy khác: hỏi trước khi ghi đè; chọn bản mới nhất thì form nạp lại", async () => {
        const user = userEvent.setup();
        let stored = makeDetail();
        const calls = mockApi({
            ...emptyWall,
            "GET /api/memories/m1": () => ({ status: 200, body: stored }),
            "PATCH /api/memories/m1": ({ body }) => {
                const input = body as { title: string; baseUpdatedAt?: string };
                if (input.baseUpdatedAt && input.baseUpdatedAt !== stored.updatedAt) return { status: 409, body: { code: "CONFLICT" } };
                stored = makeDetail({ title: input.title, updatedAt: "2026-12-26T09:00:00.000Z" });
                return { status: 200, body: stored };
            },
        });
        renderApp("/memories/m1/edit");
        const saveTitle = async (text: string) => {
            const title = screen.getByLabelText(/^Tên kỷ niệm/);
            await user.clear(title);
            await user.type(title, text);
            await user.click(screen.getByRole("button", { name: "Lưu kỷ niệm" }));
        };
        await screen.findByLabelText(/^Tên kỷ niệm/, undefined, SLOW);
        stored = makeDetail({ title: "Sửa từ điện thoại", updatedAt: "2026-12-26T08:00:00.000Z" });
        await saveTitle("Sửa từ máy tính");
        expect(await screen.findByRole("alert")).toHaveTextContent("vừa được sửa ở nơi khác");

        await user.click(screen.getByRole("button", { name: "Mở bản mới nhất" }));
        await waitFor(() => expect(screen.getByLabelText(/^Tên kỷ niệm/)).toHaveValue("Sửa từ điện thoại"), SLOW);
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();

        stored = makeDetail({ title: "Sửa lần nữa", updatedAt: "2026-12-26T08:30:00.000Z" });
        await saveTitle("Bản của mình");
        await user.click(await screen.findByRole("button", { name: "Lưu bản đang sửa" }));
        expect(await screen.findByRole("heading", { level: 1, name: "Bản của mình" }, SLOW)).toBeInTheDocument();
        expect(calls.filter(call => call.method === "PATCH").at(-1)?.body).not.toHaveProperty("baseUpdatedAt");
    }, 30_000);

    it("mở lại trang sửa: chờ bản mới từ server, không điền dữ liệu cũ trong bộ nhớ đệm", async () => {
        let stored = makeDetail();
        mockApi({ ...emptyWall, "GET /api/memories/m1": () => ({ status: 200, body: stored }) });
        const router = renderApp("/m/m1");
        await screen.findByRole("heading", { level: 1, name: "Đà Lạt mùa mưa" }, SLOW);
        stored = makeDetail({ title: "Tên mới từ máy khác" });
        await act(() => router.navigate("/memories/m1/edit"));
        expect(await screen.findByLabelText(/^Tên kỷ niệm/, undefined, SLOW)).toHaveValue("Tên mới từ máy khác");
    }, 20_000);

    it("phiên hết hạn khi lưu: tới trang đăng nhập kèm đường quay lại, nháp còn nguyên", async () => {
        const user = userEvent.setup();
        mockApi({
            ...emptyWall,
            "GET /api/memories/m1": { status: 200, body: makeDetail() },
            "PATCH /api/memories/m1": { status: 401, body: { code: "UNAUTHORIZED" } },
        });
        const router = renderApp("/memories/m1/edit");
        await user.type(await screen.findByLabelText(/^Tên kỷ niệm/, undefined, SLOW), "!");
        await user.click(screen.getByRole("button", { name: "Lưu kỷ niệm" }));
        await screen.findByRole("heading", { level: 1, name: "Đăng nhập" });
        expect(router.state.location.search).toBe("?redirect=%2Fmemories%2Fm1%2Fedit");
        expect(localStorage.getItem(`${DRAFT_PREFIX}u1.m1`)).toContain("Đà Lạt mùa mưa!");
    }, 20_000);

    it("ngày trống hoặc bài quá dài: báo đúng chỗ, không gửi", async () => {
        const user = userEvent.setup();
        const contentHtml = `<p>${"a".repeat(LIMITS.contentMax)}</p>`;
        const calls = mockApi({ ...emptyWall, "GET /api/memories/m1": { status: 200, body: makeDetail({ contentHtml }) } });
        renderApp("/memories/m1/edit");
        const date = await screen.findByLabelText("Ngày kỷ niệm", undefined, SLOW);
        fireEvent.change(date, { target: { value: "" } });
        await user.click(screen.getByRole("button", { name: "Lưu kỷ niệm" }));
        expect(screen.getByRole("alert")).toHaveTextContent("Chọn một ngày có thật");
        fireEvent.change(date, { target: { value: "2024-01-02" } });
        await user.click(screen.getByRole("button", { name: "Lưu kỷ niệm" }));
        expect(screen.getByRole("alert")).toHaveTextContent("Câu chuyện dài quá");
        expect(calls.some(call => call.method === "PATCH")).toBe(false);
    }, 20_000);

    it("viết dở được giữ lại; mở lại thì có nháp, bấm Bỏ nháp thì về form trống", async () => {
        const user = userEvent.setup();
        mockApi(emptyWall);
        localStorage.setItem(draftKey, JSON.stringify({ title: "Viết dở", contentHtml: "<p>Đang kể…</p>" }));
        renderApp("/memories/new");
        expect(await screen.findByText("Đã mở lại bản nháp bạn viết dở.", undefined, SLOW)).toBeInTheDocument();
        const title = screen.getByLabelText(/^Tên kỷ niệm/);
        expect(title).toHaveValue("Viết dở");
        expect(await screen.findByRole("textbox", { name: "Câu chuyện" })).toHaveTextContent("Đang kể…");

        await user.type(title, " tiếp");
        await waitFor(() => expect(localStorage.getItem(draftKey)).toContain("Viết dở tiếp"), { timeout: 2000 });

        await user.click(screen.getByRole("button", { name: "Bỏ nháp" }));
        expect(title).toHaveValue("");
        await waitFor(() => expect(screen.getByRole("textbox", { name: "Câu chuyện" })).not.toHaveTextContent("Đang kể…"));
        expect(localStorage.getItem(draftKey)).toBeNull();
    }, 20_000);

    it("đăng xuất thì xoá nháp trên máy", async () => {
        const user = userEvent.setup();
        mockApi({ ...signedIn, "POST /api/auth/logout": { status: 204 } });
        localStorage.setItem(draftKey, JSON.stringify({ title: "Riêng tư" }));
        renderApp("/");
        await user.click(await screen.findByRole("button", { name: /^Tài khoản của/ }));
        await user.click(screen.getByRole("button", { name: "Đăng xuất" }));
        await waitFor(() => expect(localStorage.getItem(draftKey)).toBeNull());
    });
});

describe("thùng rác", () => {
    it("hiện số ngày còn lại; xoá hẳn phải xác nhận", async () => {
        const user = userEvent.setup();
        let items = [makeCard({ deletedAt: new Date(Date.now() - 24 * 60 * 60 * 1000 - 1000).toISOString() })];
        const calls = mockApi({
            ...emptyWall,
            "GET /api/memories": () => page(items),
            "DELETE /api/memories/m1/permanent": () => {
                items = [];
                return { status: 204 };
            },
        });
        renderApp("/trash");
        const item = await screen.findByRole("article", { name: "Đà Lạt mùa mưa" });
        expect(item).toHaveTextContent("Còn 29 ngày");
        expect(calls.find(call => call.path === "/api/memories")?.search).toBe("trash=1");

        await user.click(within(item).getByRole("button", { name: "Xoá hẳn" }));
        expect(calls.some(call => call.method === "DELETE")).toBe(false);
        expect(item).toHaveTextContent("Không thể lấy lại");
        await user.click(within(item).getByRole("button", { name: "Xoá hẳn" }));
        expect(await screen.findByText("Thùng rác trống.")).toBeInTheDocument();
        expect(calls.some(call => call.method === "DELETE" && call.path === "/api/memories/m1/permanent")).toBe(true);
    });

    it("khôi phục", async () => {
        const user = userEvent.setup();
        let items = [makeCard({ deletedAt: new Date().toISOString() })];
        mockApi({
            ...emptyWall,
            "GET /api/memories": () => page(items),
            "POST /api/memories/m1/restore": () => {
                items = [];
                return { status: 204 };
            },
        });
        renderApp("/trash");
        await user.click(await screen.findByRole("button", { name: "Khôi phục" }));
        expect(await screen.findByText("Thùng rác trống.")).toBeInTheDocument();
    });
});

describe("các chỗ khác", () => {
    it("trang chủ dẫn tới Tường; chưa đăng nhập thì qua trang đăng nhập", async () => {
        renderApp("/");
        expect(await screen.findByRole("link", { name: "Bắt đầu lưu kỷ niệm" })).toHaveAttribute("href", "/login?redirect=%2Fwall");
    });

    it("header có Tường khi đã đăng nhập; avatar là ảnh; Cài đặt có dung lượng", async () => {
        mockApi({
            "GET /api/me": {
                status: 200,
                body: makeMe({ avatarUrl: "/media/av/lg", storage: { usedBytes: 12.5 * 1024 * 1024, quotaBytes: 100 * 1024 * 1024 } }),
            },
        });
        renderApp("/settings");
        expect(await screen.findByText("Đã dùng 12,5 MB trên 100 MB")).toBeInTheDocument();
        const nav = screen.getByRole("navigation", { name: "Điều hướng chính" });
        expect(within(nav).getByRole("link", { name: "Tường" })).toHaveAttribute("href", "/wall");
        expect(screen.getByRole("button", { name: /^Tài khoản của/ }).querySelector("img")).toHaveAttribute("src", "/media/av/lg");
    });
});
