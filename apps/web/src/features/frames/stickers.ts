import type { FrameStickerId } from "@memory/shared";
import balloon from "./stickers/balloon.svg";
import camera from "./stickers/camera.svg";
import clover from "./stickers/clover.svg";
import heart from "./stickers/heart.svg";
import holly from "./stickers/holly.svg";
import lantern from "./stickers/lantern.svg";
import mai from "./stickers/mai.svg";
import plane from "./stickers/plane.svg";
import postmark from "./stickers/postmark.svg";
import tape from "./stickers/tape.svg";

/** Sticker tự vẽ (không dùng tài sản có bản quyền) và bề rộng so với khung */
export const STICKERS: Record<FrameStickerId, { src: string; width: string }> = {
    mai: { src: mai, width: "38%" },
    lantern: { src: lantern, width: "24%" },
    holly: { src: holly, width: "34%" },
    balloon: { src: balloon, width: "30%" },
    heart: { src: heart, width: "20%" },
    plane: { src: plane, width: "32%" },
    camera: { src: camera, width: "30%" },
    clover: { src: clover, width: "22%" },
    tape: { src: tape, width: "36%" },
    postmark: { src: postmark, width: "42%" },
};
