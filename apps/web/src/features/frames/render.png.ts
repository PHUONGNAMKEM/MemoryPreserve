import { domToBlob } from "modern-screenshot";

/** 360 x 450 trên trang thành 1080 x 1350 */
const SCALE = 3;

export async function renderPng(stage: HTMLElement): Promise<Blob> {
    await document.fonts.ready;
    return domToBlob(stage, { scale: SCALE, width: 360, height: 450 });
}
