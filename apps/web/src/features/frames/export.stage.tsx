import type { FrameConfig } from "@memory/shared";
import type { Ref } from "react";
import { type ExportBackground } from "./export.background";
import "./export.css";
import { FrameShell } from "./memory.frame";

type ExportStageProps = {
    ref?: Ref<HTMLDivElement>;
    frame: FrameConfig | null;
    photoUrl: string;
    title: string | null;
    date: string;
    background: ExportBackground;
    showTitle: boolean;
};

/**
 * Tờ ảnh 4:5 để tải về, cỡ 360 x 450 trên trang. `renderPng` chụp đúng phần tử này ở mức 3 lần,
 * nên người dùng thấy gì thì tải về cái đó. Mọi chuyển động đứng yên (export.css).
 */
export function ExportStage({ ref, frame, photoUrl, title, date, background, showTitle }: ExportStageProps) {
    const caption = showTitle && title ? title : null;
    return (
        <div ref={ref} className="export-stage" data-background={background}>
            <div className="export-frame" data-captioned={caption ? true : undefined}>
                <FrameShell frame={frame} title={title} date={date} detail>
                    <img src={photoUrl} alt="" />
                </FrameShell>
            </div>
            {caption ? <div className="export-title">{caption}</div> : null}
        </div>
    );
}
