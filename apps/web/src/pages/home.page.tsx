import type { MemoryCategory } from "@memory/shared";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import lessonScene from "../assets/demo/lesson.svg";
import techScene from "../assets/demo/tech.svg";
import travelScene from "../assets/demo/travel.svg";
import { buttonStyles } from "../components/ui/button.styles";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

type DemoFrame = { category: MemoryCategory; scene: string; className: string };

/**
 * Ba khung mẫu xem trước hệ thống khung (Phase 3 làm thật). Viền dày đều nhau ở mọi mẫu.
 * Ảnh minh hoạ tự vẽ (assets/demo), không dùng ảnh có bản quyền.
 */
const DEMO_FRAMES: DemoFrame[] = [
    { category: "TECH", scene: techScene, className: "frame-demo frame-demo--silver" },
    { category: "TRAVEL", scene: travelScene, className: "frame-demo frame-demo--paper" },
    { category: "LESSON", scene: lessonScene, className: "frame-demo frame-demo--walnut" },
];

const FEATURES = ["private", "frames", "community"] as const;

export function HomePage() {
    const { t } = useTranslation();
    useDocumentTitle(t("brand.tagline"));

    return (
        <>
            <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-16 pb-16 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-28">
                <div>
                    <h1 className="text-4xl leading-[1.15] font-semibold tracking-tight text-balance sm:text-5xl">{t("home.title")}</h1>
                    <p className="mt-5 max-w-xl text-lg leading-relaxed text-fg-muted">{t("home.subtitle")}</p>
                    <div className="mt-8 flex flex-wrap items-center gap-3">
                        <span className={buttonStyles.upcoming} aria-disabled="true">
                            {t("home.ctaStart")}
                            <span className="rounded-full bg-surface-strong px-2 py-0.5 text-xs font-medium">{t("common.comingSoon")}</span>
                        </span>
                        <Link to="/donate" className={buttonStyles.secondary}>
                            {t("home.ctaDonate")}
                        </Link>
                    </div>
                </div>

                <div aria-hidden="true" className="grid grid-cols-3 items-start gap-3 sm:gap-5">
                    {DEMO_FRAMES.map(({ category, scene, className }, index) => (
                        <figure key={category} className={index === 1 ? "translate-y-6" : undefined}>
                            <div className={className}>
                                <div className="frame-demo__photo">
                                    <img src={scene} alt="" className="size-full object-cover" />
                                </div>
                            </div>
                            <figcaption className="mt-3 text-center text-xs text-fg-muted">{t(`categories.${category}`)}</figcaption>
                        </figure>
                    ))}
                </div>
            </section>

            <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
                <h2 className="sr-only">{t("home.featuresTitle")}</h2>
                <ul className="grid gap-8 sm:grid-cols-3">
                    {FEATURES.map(key => (
                        <li key={key} className="border-t border-line pt-5">
                            <h3 className="font-semibold">{t(`home.features.${key}.title`)}</h3>
                            <p className="mt-2 text-sm leading-relaxed text-fg-muted">{t(`home.features.${key}.body`)}</p>
                        </li>
                    ))}
                </ul>
            </section>
        </>
    );
}
