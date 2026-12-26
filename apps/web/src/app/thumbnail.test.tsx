import type { MediaInfo } from "@memory/shared";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../i18n";
import { ApiError } from "../lib/api";
import { DRAFT_PREFIX } from "../lib/drafts";
import { cropThumbnail, uploadThumbnail, type CropArea } from "../lib/image";
import { makeMe, mockApi } from "../test/api.mock";
import { AppProviders } from "./providers";
import { routes } from "./routes";

// jsdom không giải mã được ảnh: thay phần cắt, nén và tải lên
vi.mock("../lib/image", async importOriginal => ({
    ...(await importOriginal<object>()),
    cropThumbnail: vi.fn(),
    uploadThumbnail: vi.fn(),
}));
const AREA = { x: 10, y: 20, width: 400, height: 500 };
vi.mock("react-easy-crop", () => ({
    default: function Cropper({ onCropComplete }: { onCropComplete: (area: CropArea, pixels: CropArea) => void }) {
        useEffect(() => onCropComplete(AREA, AREA), []); // eslint-disable-line react-hooks/exhaustive-deps -- chỉ báo một lần như khi ảnh vừa tải xong
        return <div data-testid="cropper" />;
    },
}));

const SLOW = { timeout: 15_000 };
const PHOTO: MediaInfo = { id: "photo-1", width: 400, height: 500, lqip: "data:," };
const FILE = new File(["x"], "anh.jpg", { type: "image/jpeg" });

const saved = {
    id: "m9",
    title: "Zenitsu",
    category: "OTHER",
    memoryDate: "2026-12-27",
    isFavorite: false,
    thumbnail: PHOTO,
    frame: null,
    createdAt: "2026-12-27T00:00:00.000Z",
    updatedAt: "2026-12-27T00:00:00.000Z",
    deletedAt: null,
    tags: [],
    contentHtml: "",
};

/** Mở form, chọn ảnh và dừng ở bước cắt, chưa bấm "Dùng ảnh này" */
async function pickPhoto() {
    const calls = mockApi({
        "GET /api/me": { status: 200, body: makeMe() },
        "POST /api/memories": { status: 201, body: saved },
        "GET /api/memories/m9": { status: 200, body: saved },
    });
    const router = createMemoryRouter(routes, { initialEntries: ["/memories/new"] });
    render(
        <AppProviders>
            <RouterProvider router={router} />
        </AppProviders>,
    );
    const user = userEvent.setup();
    await user.upload(await screen.findByLabelText("Ảnh đại diện", undefined, SLOW), FILE);
    expect(screen.getByTestId("cropper")).toBeInTheDocument();
    return { calls, router, user };
}

/** Giữ việc tải lên lại tới khi gọi `finish` */
function holdUpload() {
    let finish!: (photo: MediaInfo) => void;
    let fail!: (reason: unknown) => void;
    vi.mocked(uploadThumbnail).mockImplementationOnce(
        () =>
            new Promise((resolve, reject) => {
                finish = resolve;
                fail = reject;
            }),
    );
    return { finish: () => finish(PHOTO), fail: (reason: unknown) => fail(reason) };
}

beforeEach(async () => {
    await i18n.changeLanguage("vi");
    let count = 0;
    URL.createObjectURL = vi.fn(() => `blob:${++count}`);
    URL.revokeObjectURL = vi.fn();
    vi.mocked(cropThumbnail).mockReset().mockResolvedValue(new Blob());
    vi.mocked(uploadThumbnail).mockReset().mockResolvedValue(PHOTO);
});

describe("ảnh đại diện đang cắt dở", () => {
    it("bấm Lưu ngay: tự dùng phần đang chọn, chờ tải xong rồi lưu, kèm chữ gõ thêm trong lúc chờ", async () => {
        const { calls, router, user } = await pickPhoto();
        const upload = holdUpload();
        const save = screen.getByRole("button", { name: "Lưu kỷ niệm" });
        expect(save).toBeEnabled();
        await user.click(save);
        expect(screen.getByRole("button", { name: "Đang lưu…" })).toBeDisabled();
        expect(cropThumbnail).toHaveBeenCalledExactlyOnceWith(FILE, AREA);
        await user.type(screen.getByLabelText(/^Tên kỷ niệm/), "Zenitsu");
        expect(calls.some(call => call.method === "POST")).toBe(false);
        upload.finish();
        await waitFor(() => expect(router.state.location.pathname).toBe("/m/m9"));
        expect(calls.find(call => call.method === "POST")?.body).toMatchObject({ thumbnailId: "photo-1", title: "Zenitsu" });
        expect(uploadThumbnail).toHaveBeenCalledOnce();
    }, 20_000);

    it("bấm Đổi khung: xem khung trên ảnh của mình ngay, chọn xong thấy khung trong form dù ảnh còn đang tải", async () => {
        const { user } = await pickPhoto();
        const upload = holdUpload();
        await user.click(screen.getByRole("button", { name: "Đổi khung" }));
        // blob:1 là ảnh gốc, blob:2 là bản đã cắt
        await waitFor(() => expect(document.querySelector("dialog .mf-photo img")).toHaveAttribute("src", "blob:2"));
        await user.click(screen.getByRole("radio", { name: "Sơn mài" }));
        await user.click(screen.getByRole("button", { name: "Dùng khung này" }));
        const frame = () => document.querySelector("form .mf")!;
        expect(frame()).toHaveAttribute("data-border", "lacquer");
        expect(frame().querySelector("img")).toHaveAttribute("src", "blob:2");
        upload.finish();
        expect(await screen.findByRole("button", { name: "Cắt lại" })).toBeInTheDocument();
        expect(frame()).toHaveAttribute("data-border", "lacquer");
        await user.click(screen.getByRole("button", { name: "Cắt lại" }));
        expect(screen.getByTestId("cropper")).toBeInTheDocument();
    }, 20_000);

    it("tải ảnh lên bị lỗi khi bấm Lưu: về lại bước cắt kèm lý do, không gửi kỷ niệm; bấm Lưu lần nữa là được", async () => {
        const { calls, router, user } = await pickPhoto();
        const upload = holdUpload();
        await user.click(screen.getByRole("button", { name: "Lưu kỷ niệm" }));
        await waitFor(() => expect(uploadThumbnail).toHaveBeenCalled());
        upload.fail(new ApiError(502, "STORAGE_UNAVAILABLE", "x"));
        expect(await screen.findByRole("alert")).toHaveTextContent("kho ảnh");
        expect(screen.getByTestId("cropper")).toBeInTheDocument();
        expect(calls.some(call => call.method === "POST")).toBe(false);
        await user.click(screen.getByRole("button", { name: "Lưu kỷ niệm" }));
        await waitFor(() => expect(router.state.location.pathname).toBe("/m/m9"));
    }, 20_000);

    it("ngày sai thì báo ngay, chưa tải ảnh lên", async () => {
        const { user } = await pickPhoto();
        fireEvent.change(screen.getByLabelText("Ngày kỷ niệm"), { target: { value: "" } });
        await user.click(screen.getByRole("button", { name: "Lưu kỷ niệm" }));
        expect(screen.getByRole("alert")).toHaveTextContent("Chọn một ngày có thật");
        expect(uploadThumbnail).not.toHaveBeenCalled();
    }, 20_000);

    it("bỏ nháp trong lúc ảnh còn đang tải: form trống hẳn, ảnh tải xong không chui vào", async () => {
        localStorage.setItem(`${DRAFT_PREFIX}u1.new`, JSON.stringify({ title: "Viết dở" }));
        const { user } = await pickPhoto();
        const upload = holdUpload();
        await user.click(screen.getByRole("button", { name: "Dùng ảnh này" }));
        await waitFor(() => expect(uploadThumbnail).toHaveBeenCalled());
        await user.click(screen.getByRole("button", { name: "Bỏ nháp" }));
        upload.finish();
        await new Promise(resolve => setTimeout(resolve, 50));
        expect(screen.getByText("Chọn ảnh")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Đổi ảnh" })).not.toBeInTheDocument();
    }, 20_000);

    it("huỷ khi đang cắt lại thì quay về ảnh đang dùng", async () => {
        const { user } = await pickPhoto();
        await user.click(screen.getByRole("button", { name: "Dùng ảnh này" }));
        await user.click(await screen.findByRole("button", { name: "Cắt lại" }));
        await user.click(screen.getAllByRole("button", { name: "Huỷ" })[0]!);
        expect(screen.getByRole("button", { name: "Đổi ảnh" })).toBeInTheDocument();
    }, 20_000);
});
