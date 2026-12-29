import type { FramePresetId } from "@memory/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import lessonScene from "../../assets/demo/lesson.svg";
import techScene from "../../assets/demo/tech.svg";
import travelScene from "../../assets/demo/travel.svg";
import { chip } from "./editor.styles";
import { FrameShell } from "./memory.frame";

/** Ảnh minh hoạ tự vẽ (assets/demo), không dùng ảnh có bản quyền */
const SCENES = [
    { category: "TRAVEL", src: travelScene },
    { category: "TECH", src: techScene },
    { category: "LESSON", src: lessonScene },
] as const;

/** Vài mẫu khác hẳn nhau, đủ thấy hệ thống khung làm được gì */
const PRESETS: FramePresetId[] = [
    "polaroid",
    "gallery",
    "walnut",
    "silver",
    "sunset",
    "spectrum",
    "film",
    "airmail",
    "terminal",
    "midautumn",
    "christmas",
    "thin",
];

/** Khách thử đổi khung ngay ở trang chủ, không cần đăng nhập và không gửi gì lên server */
export function FrameDemo() {
    const { t } = useTranslation();
    const [scene, setScene] = useState<(typeof SCENES)[number]>(SCENES[0]);
    const [preset, setPreset] = useState<FramePresetId>("polaroid");

    return (
        <div className="mt-8 grid items-center gap-10 md:grid-cols-[minmax(0,20rem)_1fr] md:gap-16">
            <div className="mx-auto w-full max-w-72 md:max-w-none">
                <FrameShell frame={{ v: 1, preset }} title={t("home.demo.caption")} date="2024-07-15" detail>
                    <img src={scene.src} alt={t("home.demo.alt", { frame: t(`frames.presets.${preset}`) })} />
                </FrameShell>
            </div>
            <div className="space-y-7">
                <fieldset>
                    <legend className="text-sm font-semibold">{t("home.demo.photo")}</legend>
                    <div className="mt-3 flex flex-wrap gap-2">
                        {SCENES.map(item => (
                            <label key={item.category} className={chip(item === scene)}>
                                <input
                                    type="radio"
                                    name="demo-scene"
                                    className="sr-only"
                                    checked={item === scene}
                                    onChange={() => setScene(item)}
                                />
                                {t(`categories.${item.category}`)}
                            </label>
                        ))}
                    </div>
                </fieldset>
                <fieldset>
                    <legend className="text-sm font-semibold">{t("home.demo.frame")}</legend>
                    <div className="mt-3 flex flex-wrap gap-2">
                        {PRESETS.map(id => (
                            <label key={id} className={chip(id === preset)}>
                                <input
                                    type="radio"
                                    name="demo-frame"
                                    className="sr-only"
                                    checked={id === preset}
                                    onChange={() => setPreset(id)}
                                />
                                {t(`frames.presets.${id}`)}
                            </label>
                        ))}
                    </div>
                </fieldset>
            </div>
        </div>
    );
}
