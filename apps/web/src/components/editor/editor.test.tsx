import type { Editor } from "@tiptap/core";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../../i18n";
import { ApiError } from "../../lib/api";
import { fitSize, thumbnailSize, uploadContentImage } from "../../lib/image";
import { CHANGE_CASE } from "./change.case";
import { fontNameOf, FONTS } from "./fonts";
import { RichEditor } from "./rich.editor";
import { TEMPLATE_IDS } from "./templates";

// jsdom không giải mã được ảnh: bỏ bước nén và tải lên, giữ nguyên các hàm tính cỡ
vi.mock("../../lib/image", async importOriginal => ({ ...(await importOriginal<object>()), uploadContentImage: vi.fn() }));

/** Dựng trình soạn thảo, chọn toàn bộ chữ rồi trả về hàm đọc HTML mới nhất */
async function openEditor(initialHtml: string) {
    let latest = initialHtml;
    function Host() {
        const [, setHtml] = useState(initialHtml);
        return (
            <RichEditor
                initialHtml={initialHtml}
                label="Câu chuyện"
                onUploadingChange={() => {}}
                onChange={html => {
                    latest = html;
                    setHtml(html);
                }}
            />
        );
    }
    render(<Host />);
    const text = await screen.findByRole("textbox", { name: "Câu chuyện" });
    // Tiptap gắn editor vào phần tử soạn thảo
    const { editor } = text as HTMLElement & { editor: Editor };
    return { user: userEvent.setup(), text, editor, selectAll: () => editor.commands.selectAll(), html: () => latest };
}

beforeEach(async () => {
    await i18n.changeLanguage("vi");
    // jsdom không tính được vị trí chữ
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    Range.prototype.getBoundingClientRect = () => new DOMRect();
    document.elementFromPoint = vi.fn(() => null);
});

describe("thanh công cụ", () => {
    it("đậm, phông, cỡ chữ và căn giữa áp đúng vào phần đang chọn", async () => {
        const { user, selectAll, html } = await openEditor("<p>Xin chào</p>");
        selectAll();
        await user.click(screen.getByRole("button", { name: "Đậm" }));
        await user.selectOptions(screen.getByLabelText("Phông chữ"), "Poppins");
        await user.selectOptions(screen.getByLabelText("Cỡ chữ"), "24px");
        await user.click(screen.getByRole("button", { name: "Căn giữa" }));
        await waitFor(() => expect(html()).toContain("<strong>"));
        expect(html()).toMatch(/font-family: (&quot;|"|')?Poppins/);
        expect(html()).toContain("font-size: 24px");
        expect(html()).toContain("text-align: center");
        expect(screen.getByRole("button", { name: "Đậm" })).toHaveAttribute("aria-pressed", "true");
    });

    it("màu chữ và tô nền; tô nền thì chữ tự thành màu tối để đọc được ở theme đêm", async () => {
        const { user, selectAll, html } = await openEditor("<p>Xin chào</p>");
        selectAll();
        await user.click(screen.getByRole("button", { name: "Tô nền chữ" }));
        await user.click(screen.getByRole("button", { name: "#fde68a" }));
        expect(html()).toMatch(/background-color: (#fde68a|rgb\(253, 230, 138\))/);
        expect(html()).toMatch(/[" ]color: (#1f2430|rgb\(31, 36, 48\))/);

        await user.click(screen.getByRole("button", { name: "Bỏ màu" }));
        expect(html()).toBe("<p>Xin chào</p>");
    });

    it("tiêu đề, danh sách và chèn dàn ý", async () => {
        const { user, selectAll, html } = await openEditor("<p>Xin chào</p>");
        selectAll();
        await user.selectOptions(screen.getByLabelText("Kiểu đoạn"), "2");
        expect(html()).toContain("<h2>Xin chào</h2>");
        await user.selectOptions(screen.getByLabelText("Chèn dàn ý"), TEMPLATE_IDS[2]);
        expect(html()).toContain("Khoảnh khắc đẹp nhất");
    });

    it("liên kết: tự thêm https://, từ chối javascript:", async () => {
        const { user, selectAll, html } = await openEditor("<p>Xin chào</p>");
        selectAll();
        await user.click(screen.getByRole("button", { name: "Liên kết" }));
        await user.type(screen.getByLabelText("Địa chỉ liên kết"), "example.com{Enter}");
        expect(html()).toContain('href="https://example.com"');

        selectAll();
        await user.click(screen.getByRole("button", { name: "Liên kết" }));
        const input = screen.getByLabelText("Địa chỉ liên kết");
        await user.clear(input);
        await user.type(input, "javascript:alert(1){Enter}");
        expect(html()).not.toContain('href="javascript:');
    });

    it("bảng màu và ô liên kết: bấm vào bài thì còn mở, bấm ra ngoài hoặc Esc thì đóng; địa chỉ đang gõ được giữ", async () => {
        const { user, text } = await openEditor("<p>Xin chào</p>");
        await user.click(screen.getByRole("button", { name: "Màu chữ" }));
        await user.click(text);
        expect(screen.getByRole("group", { name: "Màu chữ" })).toBeInTheDocument();
        await user.click(document.body);
        expect(screen.queryByRole("group", { name: "Màu chữ" })).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Liên kết" }));
        await user.type(screen.getByLabelText("Địa chỉ liên kết"), "ifanit.io.vn");
        await user.click(document.body);
        expect(screen.queryByLabelText("Địa chỉ liên kết")).not.toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Liên kết" }));
        expect(screen.getByLabelText("Địa chỉ liên kết")).toHaveValue("ifanit.io.vn");
        await user.keyboard("{Escape}");
        expect(screen.queryByLabelText("Địa chỉ liên kết")).not.toBeInTheDocument();
    });

    it("xoá hết chữ thì nội dung là chuỗi rỗng", async () => {
        const { user, text, selectAll, html } = await openEditor("<p>Xin chào</p>");
        selectAll();
        text.focus();
        await user.keyboard("{Backspace}");
        expect(html()).toBe("");
    });
});

describe("ảnh trong bài", () => {
    const mediaId = (name: string) => name.padEnd(20, "0");
    const photo = (name: string) => new File(["x"], name, { type: "image/png" });
    /** Thứ tự ảnh trong bài, đọc từ HTML mới nhất */
    const order = (html: string) => [...html.matchAll(/src="\/media\/([a-z]+)0*\/md"/g)].map(match => match[1]);
    const clipboard = (html: string, files: File[] = []) => ({
        clipboardData: {
            files,
            types: ["text/html", ...(files.length > 0 ? ["Files"] : [])],
            getData: (type: string) => (type === "text/html" ? html : ""),
        },
    });

    beforeEach(() => {
        vi.mocked(uploadContentImage).mockImplementation(async file => ({
            id: mediaId((file as File).name),
            width: 800,
            height: 600,
            lqip: "data:image/webp;base64,AA==",
        }));
    });

    it("chèn nhiều ảnh, chèn thêm rồi gõ tiếp: không ảnh nào bị thay mất", async () => {
        const { user, editor, html } = await openEditor("<p>Mở đầu</p>");
        act(() => void editor.commands.focus("end"));
        const input = screen.getByTestId("editor-image-input");
        await user.upload(input, [photo("a"), photo("b")]);
        await waitFor(() => expect(order(html())).toEqual(["a", "b"]));
        await user.upload(input, photo("c"));
        await waitFor(() => expect(order(html())).toEqual(["a", "b", "c"]));

        act(() => void editor.commands.insertContent("Kết"));
        expect(order(html())).toEqual(["a", "b", "c"]);
        expect(html()).toMatch(/^<p>Mở đầu<\/p>.*<p>Kết<\/p>$/s);
    });

    it("thả nhiều ảnh vào giữa bài: đúng thứ tự, đúng chỗ thả", async () => {
        const { text, editor, html } = await openEditor("<p>Một</p><p>Hai</p>");
        vi.spyOn(editor.view, "posAtCoords").mockReturnValue({ pos: 5, inside: -1, affinity: 1 });
        fireEvent.drop(text, { dataTransfer: { files: [photo("a"), photo("b")], types: ["Files"], getData: () => "" } });
        await waitFor(() => expect(order(html())).toEqual(["a", "b"]));
        expect(html()).toMatch(/^<p>Một<\/p><img.*<img.*<p>Hai<\/p>$/s);
    });

    it("một ảnh lỗi: báo lỗi, ảnh đã tải xong vẫn vào bài", async () => {
        vi.mocked(uploadContentImage)
            .mockResolvedValueOnce({ id: mediaId("a"), width: 800, height: 600, lqip: "" })
            .mockRejectedValueOnce(new ApiError(413, "QUOTA_EXCEEDED", "Storage quota exceeded"));
        const { user, html } = await openEditor("");
        await user.upload(screen.getByTestId("editor-image-input"), [photo("a"), photo("b")]);
        expect(await screen.findByRole("alert")).toHaveTextContent(/^Chưa chèn được ảnh “b”\. Đã hết dung lượng ảnh\./);
        expect(order(html())).toEqual(["a"]);
    });

    it("dán chữ kèm ảnh từ trang khác: giữ chữ, bỏ ảnh và báo; ảnh của chính trang này được giữ", async () => {
        const { text, html } = await openEditor("");
        const own = `${window.location.origin}/media/${mediaId("a")}/md`;
        fireEvent.paste(text, clipboard(`<p>Chữ hay</p><img src="https://example.com/x.png"><img src="${own}"><p>Hết</p>`));
        expect(await screen.findByRole("status")).toHaveTextContent("Ảnh từ trang khác không dán kèm được.");
        expect(html()).toContain("Chữ hay");
        expect(html()).not.toContain("example.com");
        expect(order(html())).toEqual(["a"]);
    });

    it("dán đúng một tấm ảnh chép từ web: tải file ảnh lên", async () => {
        const { text, html } = await openEditor("");
        fireEvent.paste(text, clipboard('<img src="https://example.com/x.png">', [photo("a")]));
        await waitFor(() => expect(order(html())).toEqual(["a"]));
        expect(screen.queryByRole("status")).not.toBeInTheDocument();
    });

    it("mở bài kết thúc bằng ảnh rồi bấm vào: không tính là đã sửa", async () => {
        const onChange = vi.fn();
        const initialHtml = `<p>Chữ</p><img src="/media/${mediaId("a")}/md" alt="">`;
        render(<RichEditor initialHtml={initialHtml} label="Câu chuyện" onUploadingChange={() => {}} onChange={onChange} />);
        const text = await screen.findByRole("textbox", { name: "Câu chuyện" });
        const { editor } = text as HTMLElement & { editor: Editor };
        act(() => void editor.commands.focus("start"));
        await act(() => new Promise(resolve => setTimeout(resolve, 50)));
        expect(onChange).not.toHaveBeenCalled();
        act(() => void editor.commands.insertContent("Thêm "));
        expect(onChange).toHaveBeenCalledOnce();
    });
});

describe("hàm phụ", () => {
    it("đổi hoa/thường đúng với tiếng Việt", () => {
        expect(CHANGE_CASE.upper("đường về nhà")).toBe("ĐƯỜNG VỀ NHÀ");
        expect(CHANGE_CASE.lower("ĐÀ LẠT")).toBe("đà lạt");
        expect(CHANGE_CASE.title("ngày ấy ở đà lạt")).toBe("Ngày Ấy Ở Đà Lạt");
    });

    it("có Poppins; tên phông không trùng và đọc lại được từ font-family", () => {
        const names = FONTS.map(font => font.name);
        expect(names).toContain("Poppins");
        expect(new Set(names).size).toBe(names.length);
        for (const font of FONTS) expect(fontNameOf(font.value)).toBe(font.name);
    });

    it("thumbnail luôn đúng tỉ lệ 4:5 và không phóng to vùng cắt nhỏ", () => {
        expect(thumbnailSize({ width: 3000 })).toEqual({ width: 1600, height: 2000 });
        expect(thumbnailSize({ width: 400.4 })).toEqual({ width: 400, height: 500 });
        for (const width of [333, 801, 1234]) {
            const size = thumbnailSize({ width });
            expect(size.width / size.height).toBeCloseTo(0.8, 2);
        }
    });

    it("ảnh trong bài: thu cạnh dài về 2000, ảnh nhỏ giữ nguyên", () => {
        expect(fitSize(4000, 3000)).toEqual({ width: 2000, height: 1500 });
        expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
    });
});
