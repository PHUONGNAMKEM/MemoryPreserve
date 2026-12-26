import { domToBlob } from "modern-screenshot";

/** 360 x 450 trên trang thành 1080 x 1350 */
const SCALE = 3;
const WIDTH = 360;
const HEIGHT = 450;

/** Lưới nhỏ dùng để so ảnh gốc với ảnh vừa vẽ, mỗi ô là trung bình của CELL x CELL điểm */
const GRID_W = 12;
const GRID_H = 15;
const CELL = 10;

type Region = { x: number; y: number; width: number; height: number };

/** Độ sáng của từng ô lưới, null nếu trình duyệt không cho đọc canvas */
function luminance(source: CanvasImageSource, region: Region): number[] | null {
    const canvas = document.createElement("canvas");
    const [width, height] = [GRID_W * CELL, GRID_H * CELL];
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(source, region.x, region.y, region.width, region.height, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);
    const cells = Array<number>(GRID_W * GRID_H).fill(0);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const [red = 0, green = 0, blue = 0, alpha = 0] = data.subarray((y * width + x) * 4);
            const cell = Math.floor(y / CELL) * GRID_W + Math.floor(x / CELL);
            cells[cell]! += ((0.3 * red + 0.59 * green + 0.11 * blue) * alpha) / 255 / CELL ** 2;
        }
    }
    return cells;
}

/**
 * Ảnh vẽ ra có đúng là tấm ảnh gốc không. So độ sáng tương đối nên bộ lọc màu, hạt và sticker không làm sai kết quả.
 * Ảnh gốc gần như một màu thì không so được: coi như đúng.
 */
export function samePicture(source: number[], output: number[]): boolean {
    const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
    const [sourceMean, outputMean] = [mean(source), mean(output)];
    let both = 0;
    let sourceSpread = 0;
    let outputSpread = 0;
    source.forEach((value, index) => {
        const a = value - sourceMean;
        const b = (output[index] ?? 0) - outputMean;
        both += a * b;
        sourceSpread += a * a;
        outputSpread += b * b;
    });
    if (sourceSpread / source.length < 64) return true;
    return outputSpread > 0 && both / Math.sqrt(sourceSpread * outputSpread) > 0.4;
}

/** Phần ảnh gốc hiện ra khi `object-fit: cover` lấp một vùng có tỉ lệ `aspect` */
function coverRegion(photo: HTMLImageElement, aspect: number): Region {
    const { naturalWidth, naturalHeight } = photo;
    const width = Math.min(naturalWidth, naturalHeight * aspect);
    const height = width / aspect;
    return { x: (naturalWidth - width) / 2, y: (naturalHeight - height) / 2, width, height };
}

/** Safari có lúc trả về ảnh có khung mà thiếu tấm ảnh bên trong, và không báo lỗi */
async function showsPhoto(stage: HTMLElement, photo: HTMLImageElement, blob: Blob): Promise<boolean> {
    const box = photo.getBoundingClientRect();
    const frame = stage.getBoundingClientRect();
    // Tờ ảnh trong hộp thoại có thể đang thu nhỏ: tính theo tỉ lệ với cả tờ
    const ratio = (WIDTH * SCALE) / frame.width;
    const region = {
        x: (box.left - frame.left) * ratio,
        y: (box.top - frame.top) * ratio,
        width: box.width * ratio,
        height: box.height * ratio,
    };
    const image = await createImageBitmap(blob);
    try {
        const source = luminance(photo, coverRegion(photo, box.width / box.height));
        const output = luminance(image, region);
        return !source || !output || samePicture(source, output);
    } finally {
        image.close();
    }
}

/** Chụp tờ ảnh thành PNG 1080 x 1350. Không vẽ đúng được thì ném lỗi, không bao giờ trả về ảnh thiếu. */
export async function renderPng(stage: HTMLElement): Promise<Blob> {
    const photo = stage.querySelector<HTMLImageElement>(".mf-photo img");
    if (!photo) throw new Error("Export stage has no photo");
    await Promise.all([document.fonts.ready, photo.decode()]);
    // Safari hay thiếu ảnh ở lần đầu, lần sau thì đủ
    for (let attempt = 0; attempt < 3; attempt++) {
        const blob = await domToBlob(stage, { scale: SCALE, width: WIDTH, height: HEIGHT });
        if (await showsPhoto(stage, photo, blob)) return blob;
    }
    throw new Error("Browser could not draw the photo");
}
