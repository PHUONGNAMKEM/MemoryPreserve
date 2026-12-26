import type { FrameConfig } from "@memory/shared";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppProviders } from "../../app/providers";
import i18n from "../../i18n";
import { makeMe, mockApi } from "../../test/api.mock";
import { FrameEditor, type FrameEditorProps } from "./frame.editor";

const TEXTURE = { id: "t".repeat(24), width: 400, height: 400, lqip: "data:," };
const signedIn = {
    "GET /api/me": { status: 200, body: makeMe() },
    "GET /api/frame-templates": { status: 200, body: { items: [] } },
    "GET /api/frame-textures": { status: 200, body: { items: [] } },
};

function openEditor(props: Partial<FrameEditorProps> = {}) {
    const onApply = vi.fn<(frame: FrameConfig) => void>();
    const onClose = vi.fn();
    const onOuterSubmit = vi.fn();
    const { unmount } = render(
        <AppProviders>
            <form onSubmit={onOuterSubmit}>
                <FrameEditor
                    draftKey="frame.test"
                    value={null}
                    photoUrl={null}
                    title="Đà Lạt"
                    date="2024-07-15"
                    onApply={onApply}
                    onClose={onClose}
                    {...props}
                />
            </form>
        </AppProviders>,
    );
    const apply = async (user: ReturnType<typeof userEvent.setup>) => {
        await user.click(screen.getByRole("button", { name: "Dùng khung này" }));
        return onApply.mock.lastCall![0];
    };
    return { onApply, onClose, onOuterSubmit, apply, unmount };
}

const preview = () => screen.getByTestId("frame-preview").querySelector(".mf")!;
const dialog = () => screen.getByRole("dialog", { name: "Khung kỷ niệm" });
const openTab = (user: ReturnType<typeof userEvent.setup>, name: string) => user.click(screen.getByRole("tab", { name }));

/** Giữ các request `method` lại tới khi gọi hàm trả về */
function holdRequests(method: string) {
    const send = globalThis.fetch;
    let release = () => {};
    const gate = new Promise<void>(resolve => (release = resolve));
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.method === method) await gate;
        return send(input, init);
    });
    return () => release();
}

beforeEach(async () => {
    await i18n.changeLanguage("vi");
    mockApi(signedIn);
});

describe("Trình chỉnh khung", () => {
    it("chọn mẫu: ảnh xem trước đổi ngay, chỉ báo ra ngoài khi bấm dùng", async () => {
        const user = userEvent.setup();
        const { onApply, apply } = openEditor();
        expect(preview()).toHaveAttribute("data-border", "thin");
        await user.click(screen.getByRole("radio", { name: "Hoàng hôn" }));
        expect(preview()).toHaveAttribute("data-border", "sunset");
        expect(onApply).not.toHaveBeenCalled();
        expect(await apply(user)).toEqual({ v: 1, preset: "sunset" });
    });

    it("đổi tab bằng phím mũi tên, tiêu điểm đi theo", async () => {
        const user = userEvent.setup();
        openEditor();
        await user.click(screen.getByRole("tab", { name: "Mẫu" }));
        await user.keyboard("{ArrowRight}");
        expect(screen.getByRole("tab", { name: "Viền" })).toHaveFocus();
        expect(screen.getByRole("tab", { name: "Viền" })).toHaveAttribute("aria-selected", "true");
        await user.keyboard("{ArrowLeft}{ArrowLeft}");
        expect(screen.getByRole("tab", { name: "Mẫu của tôi" })).toHaveFocus();
    });

    it("viền chuyển màu: thêm màu tới 4, bớt còn 2, cho màu chạy vòng; quay về theo mẫu thì bỏ phần viền", async () => {
        const user = userEvent.setup();
        const { apply } = openEditor();
        await openTab(user, "Viền");
        await user.click(screen.getByRole("radio", { name: "Chuyển màu" }));
        await user.click(screen.getByRole("button", { name: "Thêm màu" }));
        expect(screen.queryByRole("button", { name: "Thêm màu" })).not.toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Bỏ màu 4" }));
        await user.click(screen.getByRole("button", { name: "Bỏ màu 3" }));
        expect(screen.queryByRole("button", { name: /^Bỏ màu/ })).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText("Màu 1"), { target: { value: "#112233" } });
        await user.click(screen.getByRole("checkbox", { name: "Màu chạy vòng quanh viền" }));
        const { border } = await apply(user);
        expect(border).toEqual({ kind: "gradient", colors: ["#112233", "#f58a4a"], angle: 100, spin: true });

        await user.click(within(screen.getByRole("group", { name: "Kiểu viền" })).getByRole("radio", { name: "Theo mẫu" }));
        expect(await apply(user)).toEqual({ v: 1, preset: "thin" });
    });

    it("hiệu ứng: chọn đủ 2 thì các ô khác bị khoá", async () => {
        const user = userEvent.setup();
        const { apply } = openEditor();
        await openTab(user, "Hiệu ứng");
        await user.click(screen.getByRole("checkbox", { name: "Tuyết" }));
        await user.click(screen.getByRole("checkbox", { name: "Sao" }));
        expect(screen.getByRole("checkbox", { name: "Trái tim" })).toBeDisabled();
        expect((await apply(user)).effects).toEqual(["snow", "stars"]);
        await user.click(screen.getByRole("checkbox", { name: "Tuyết" }));
        expect(screen.getByRole("checkbox", { name: "Trái tim" })).toBeEnabled();
    });

    it("sticker mỗi góc một cái, tối đa 2; chữ trên khung lấy từ ngày kỷ niệm", async () => {
        const user = userEvent.setup();
        const { apply } = openEditor();
        await openTab(user, "Trang trí");
        await user.selectOptions(screen.getByLabelText("Trên, trái"), "mai");
        await user.selectOptions(screen.getByLabelText("Dưới, phải"), "heart");
        expect(screen.getByLabelText("Trên, phải")).toBeDisabled();
        await user.selectOptions(screen.getByLabelText("Trên, trái"), "camera");
        await user.click(screen.getByRole("radio", { name: "Ngày kỷ niệm" }));
        expect(preview()).toHaveTextContent("15/7/2024");
        const frame = await apply(user);
        expect(frame.stickers).toEqual([
            { id: "heart", corner: "br" },
            { id: "camera", corner: "tl" },
        ]);
        expect(frame.caption).toEqual({ source: "date", font: "sans" });
    });

    it("bỏ phần đã chỉnh: giữ mẫu, xoá mọi phần chỉnh thêm", async () => {
        const user = userEvent.setup();
        const { apply } = openEditor({ value: { v: 1, preset: "neon", glow: "none", mat: "white" } });
        await user.click(screen.getByRole("button", { name: "Bỏ phần đã chỉnh" }));
        expect(screen.queryByRole("button", { name: "Bỏ phần đã chỉnh" })).not.toBeInTheDocument();
        expect(await apply(user)).toEqual({ v: 1, preset: "neon" });
    });

    it("lưu thành mẫu: gửi đúng khung, không gửi kèm form bên ngoài; lỗi hết chỗ có câu giải thích", async () => {
        const user = userEvent.setup();
        let full = false;
        const calls = mockApi({
            ...signedIn,
            "PATCH /api/me": { status: 200, body: makeMe() },
            "POST /api/frame-templates": () =>
                full
                    ? { status: 409, body: { code: "TEMPLATE_LIMIT" } }
                    : { status: 201, body: { id: "f1", name: "Đêm", config: { v: 1, preset: "neon" } } },
        });
        const { onOuterSubmit } = openEditor({ value: { v: 1, preset: "neon" } });
        await openTab(user, "Mẫu của tôi");
        await user.type(screen.getByLabelText("Tên mẫu"), "Đêm{Enter}");
        await waitFor(() =>
            expect(calls.find(call => call.method === "POST")?.body).toEqual({ name: "Đêm", config: { v: 1, preset: "neon" } }),
        );
        expect(onOuterSubmit).not.toHaveBeenCalled();

        full = true;
        await waitFor(() => expect(screen.getByLabelText("Tên mẫu")).toHaveValue(""));
        await user.type(screen.getByLabelText("Tên mẫu"), "Nữa{Enter}");
        expect(await screen.findByRole("alert")).toHaveTextContent("Bạn đã lưu đủ số mẫu tối đa");
        // Thao tác tiếp theo thành công thì câu lỗi cũ phải mất
        await user.click(screen.getByRole("button", { name: "Đặt khung đang chỉnh làm mặc định" }));
        expect(await screen.findByText("Đã lưu")).toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("mẫu của tôi: bấm để dùng; đặt làm khung mặc định gửi lên tài khoản", async () => {
        const user = userEvent.setup();
        const config: FrameConfig = { v: 1, preset: "polaroid", photoFilter: "sepia" };
        const calls = mockApi({
            ...signedIn,
            "GET /api/frame-templates": { status: 200, body: { items: [{ id: "f1", name: "Hè 1998", config }] } },
            "PATCH /api/me": { status: 200, body: makeMe({ defaultFrame: config }) },
        });
        const { apply } = openEditor();
        await openTab(user, "Mẫu của tôi");
        await user.click(await screen.findByRole("button", { name: "Hè 1998" }));
        expect(preview()).toHaveAttribute("data-filter", "sepia");
        await user.click(screen.getByRole("button", { name: "Đặt khung đang chỉnh làm mặc định" }));
        expect(await screen.findByRole("button", { name: "Bỏ khung mặc định" })).toBeInTheDocument();
        expect(calls.find(call => call.method === "PATCH")?.body).toEqual({ defaultFrame: config });
        expect(await apply(user)).toEqual(config);
    });

    it("xoá hoa văn đang dùng: viền trở về theo mẫu", async () => {
        const user = userEvent.setup();
        mockApi({
            ...signedIn,
            "GET /api/frame-textures": { status: 200, body: { items: [TEXTURE] } },
            [`DELETE /api/frame-textures/${TEXTURE.id}`]: { status: 204 },
        });
        const { apply } = openEditor();
        await openTab(user, "Viền");
        await user.click(await screen.findByRole("button", { name: "Dùng hoa văn 1" }));
        expect((await apply(user)).border).toEqual({ kind: "texture", mediaId: TEXTURE.id });
        await user.click(screen.getByRole("button", { name: "Xoá hoa văn 1" }));
        await user.click(screen.getByRole("button", { name: "Xoá hoa văn" }));
        await waitFor(() => expect(preview()).toHaveAttribute("data-border", "thin"));
        expect(await apply(user)).toEqual({ v: 1, preset: "thin" });
    });

    it("đổi tab trong lúc đang xoá hoa văn: viền vẫn về theo mẫu và báo ra ngoài", async () => {
        const user = userEvent.setup();
        mockApi({
            ...signedIn,
            "GET /api/frame-textures": { status: 200, body: { items: [TEXTURE] } },
            [`DELETE /api/frame-textures/${TEXTURE.id}`]: { status: 204 },
        });
        const release = holdRequests("DELETE");
        const onTextureDeleted = vi.fn();
        const { apply } = openEditor({
            value: { v: 1, preset: "neon", border: { kind: "texture", mediaId: TEXTURE.id } },
            onTextureDeleted,
        });
        await openTab(user, "Viền");
        await user.click(await screen.findByRole("button", { name: "Xoá hoa văn 1" }));
        await user.click(screen.getByRole("button", { name: "Xoá hoa văn" }));
        await openTab(user, "Hiệu ứng");
        release();
        await waitFor(() => expect(onTextureDeleted).toHaveBeenCalledExactlyOnceWith(TEXTURE.id));
        expect(await apply(user)).toEqual({ v: 1, preset: "neon" });
    });

    it("đổi tab trong lúc xoá mà bị lỗi: quay lại vẫn thấy lý do", async () => {
        const user = userEvent.setup();
        mockApi({
            ...signedIn,
            "GET /api/frame-textures": { status: 200, body: { items: [TEXTURE] } },
            [`DELETE /api/frame-textures/${TEXTURE.id}`]: { status: 502, body: { code: "STORAGE_UNAVAILABLE" } },
        });
        const release = holdRequests("DELETE");
        openEditor();
        await openTab(user, "Viền");
        await user.click(await screen.findByRole("button", { name: "Xoá hoa văn 1" }));
        await user.click(screen.getByRole("button", { name: "Xoá hoa văn" }));
        await openTab(user, "Mẫu");
        release();
        await openTab(user, "Viền");
        expect(await screen.findByRole("alert")).toHaveTextContent("kho ảnh");
    });

    it("không tải được danh sách hoa văn: báo lý do và cho thử lại", async () => {
        const user = userEvent.setup();
        let down = true;
        mockApi({
            ...signedIn,
            "GET /api/frame-textures": () =>
                down ? { status: 400, body: { code: "NETWORK" } } : { status: 200, body: { items: [TEXTURE] } },
        });
        openEditor();
        await openTab(user, "Viền");
        expect(await screen.findByRole("alert", undefined, { timeout: 10_000 })).toHaveTextContent("Không kết nối được");
        down = false;
        await user.click(screen.getByRole("button", { name: "Thử lại" }));
        expect(await screen.findByRole("button", { name: "Dùng hoa văn 1" })).toBeInTheDocument();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    }, 20_000);

    it("bấm Huỷ hộp chọn file không đóng luôn trình chỉnh khung; nhấn Esc thì đóng", async () => {
        const user = userEvent.setup();
        const { onClose } = openEditor();
        await openTab(user, "Viền");
        const input = screen.getByLabelText("Tải hoa văn lên", { selector: "input" });
        fireEvent(input, new Event("cancel", { bubbles: true }));
        expect(onClose).not.toHaveBeenCalled();
        fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
        expect(onClose).toHaveBeenCalledOnce();
    });

    it("bấm ra ngoài thì đóng; mở lại còn nguyên khung, tab và tên mẫu đang gõ; quay về khung đang dùng được", async () => {
        const user = userEvent.setup();
        const first = openEditor();
        await user.click(screen.getByRole("radio", { name: "Hoàng hôn" }));
        await openTab(user, "Mẫu của tôi");
        await user.type(screen.getByLabelText("Tên mẫu"), "Đêm");
        await user.click(dialog());
        expect(first.onClose).toHaveBeenCalledOnce();
        expect(first.onApply).not.toHaveBeenCalled();
        first.unmount();

        const { apply } = openEditor();
        expect(preview()).toHaveAttribute("data-border", "sunset");
        expect(screen.getByLabelText("Tên mẫu")).toHaveValue("Đêm");
        expect(screen.getByText(/Đang mở lại khung bạn chỉnh dở/)).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Về khung đang dùng" }));
        expect(preview()).toHaveAttribute("data-border", "thin");
        expect(screen.queryByText(/Đang mở lại/)).not.toBeInTheDocument();
        expect(await apply(user)).toEqual({ v: 1, preset: "thin" });
    });

    it.each(["Huỷ", "Dùng khung này"])("bấm %s thì không còn gì dở dang ở lần mở sau", async button => {
        const user = userEvent.setup();
        const first = openEditor();
        await user.click(screen.getByRole("radio", { name: "Neon" }));
        await user.click(screen.getByRole("button", { name: button }));
        first.unmount();
        openEditor();
        expect(preview()).toHaveAttribute("data-border", "thin");
        expect(screen.queryByText(/Đang mở lại/)).not.toBeInTheDocument();
    });

    it("chạm nhầm thì không đóng: kéo từ trong ra ngoài, nháy đúp vào nút mở, đang lưu", async () => {
        const user = userEvent.setup();
        const { onClose, unmount } = openEditor();
        await user.pointer([
            { keys: "[MouseLeft>]", target: screen.getByRole("radio", { name: "Neon" }) },
            { keys: "[/MouseLeft]", target: dialog() },
        ]);
        fireEvent.click(dialog(), { detail: 1 }); // trình duyệt gửi click tới phần tử bao cả hai điểm
        fireEvent.pointerDown(dialog());
        fireEvent.click(dialog(), { detail: 2 });
        expect(onClose).not.toHaveBeenCalled();
        unmount();

        const saving = openEditor({ busy: true });
        await user.click(dialog());
        expect(saving.onClose).not.toHaveBeenCalled();
    });

    it("đang tải hoa văn: bấm ra ngoài không đóng để viền còn nhận hoa văn, nút đóng vẫn dùng được", async () => {
        const user = userEvent.setup();
        mockApi({
            ...signedIn,
            "GET /api/frame-textures": { status: 200, body: { items: [TEXTURE] } },
            [`DELETE /api/frame-textures/${TEXTURE.id}`]: { status: 204 },
        });
        const release = holdRequests("DELETE");
        const { onClose } = openEditor();
        await openTab(user, "Viền");
        await user.click(await screen.findByRole("button", { name: "Xoá hoa văn 1" }));
        await user.click(screen.getByRole("button", { name: "Xoá hoa văn" }));
        await user.click(dialog());
        expect(onClose).not.toHaveBeenCalled();
        await user.click(screen.getByRole("button", { name: "Đóng" }));
        expect(onClose).toHaveBeenCalledOnce();
        release();
    });

    it("hỏi lại khi xoá: bấm ra ngoài là không xoá, trình chỉnh khung vẫn mở", async () => {
        const user = userEvent.setup();
        const calls = mockApi({ ...signedIn, "GET /api/frame-textures": { status: 200, body: { items: [TEXTURE] } } });
        const { onClose } = openEditor();
        await openTab(user, "Viền");
        await user.click(await screen.findByRole("button", { name: "Xoá hoa văn 1" }));
        await user.click(screen.getByRole("alertdialog", { name: /^Xoá hoa văn này/ }));
        expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
        expect(onClose).not.toHaveBeenCalled();
        expect(calls.some(call => call.method === "DELETE")).toBe(false);
    });

    it("mọi mẫu vẽ trên ảnh của người dùng; chưa có ảnh thì nói rõ là ảnh minh hoạ", () => {
        const { unmount } = openEditor({ photoUrl: "blob:cua-minh" });
        const images = [...document.querySelectorAll<HTMLImageElement>("dialog .mf-photo img")];
        expect(images.length).toBeGreaterThan(30);
        expect(images.every(image => image.src === "blob:cua-minh")).toBe(true);
        expect(screen.queryByText(/ảnh minh hoạ/)).not.toBeInTheDocument();
        unmount();
        openEditor();
        expect(screen.getByText(/ảnh minh hoạ/)).toBeInTheDocument();
    });

    it("đang lưu: khoá nút; lưu lỗi: hiện lý do trong hộp thoại", () => {
        openEditor({ busy: true, error: "Có lỗi xảy ra" });
        expect(screen.getByRole("button", { name: "Đang lưu…" })).toBeDisabled();
        expect(screen.getByRole("alert")).toHaveTextContent("Có lỗi xảy ra");
    });
});
