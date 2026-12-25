import type { MemoryCategory } from "@memory/shared";
import { BookOpen, Cpu, Frame, Heart, LockKeyhole, Plane, ShieldCheck, Sparkles, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { buttonStyles } from "../components/ui/button.styles";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

type DemoFrame = { category: MemoryCategory; icon: LucideIcon; className: string };

/** Ba khung mẫu xem trước hệ thống khung (Phase 3 làm thật). Viền dày đều nhau ở mọi mẫu. */
const DEMO_FRAMES: DemoFrame[] = [
    { category: "TECH", icon: Cpu, className: "frame-demo frame-demo--aurora" },
    { category: "TRAVEL", icon: Plane, className: "frame-demo frame-demo--sunset translate-y-6" },
    { category: "LESSON", icon: BookOpen, className: "frame-demo frame-demo--vintage" },
];

const FEATURES = [
    { key: "private", icon: LockKeyhole },
    { key: "frames", icon: Frame },
    { key: "community", icon: ShieldCheck },
] as const;

export function HomePage() {
    const { t } = useTranslation();
    useDocumentTitle(t("brand.tagline"));

    return (
        <>
            <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-14 pb-16 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-24">
                <div>
                    <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-fg-muted">
                        <Sparkles aria-hidden="true" className="size-3.5 text-accent" />
                        {t("home.eyebrow")}
                    </p>
                    <h1 className="mt-5 text-4xl leading-tight font-bold tracking-tight sm:text-5xl">
                        {t("home.titleLead")} <span className="text-gradient">{t("home.titleHighlight")}</span>
                    </h1>
                    <p className="mt-5 max-w-xl text-lg text-fg-muted">{t("home.subtitle")}</p>
                    <div className="mt-8 flex flex-wrap items-center gap-3">
                        <span className={buttonStyles.upcoming} aria-disabled="true">
                            {t("home.ctaStart")}
                            <span className="rounded-full bg-surface-strong px-2 py-0.5 text-xs font-medium">{t("common.comingSoon")}</span>
                        </span>
                        <Link to="/donate" className={buttonStyles.secondary}>
                            <Heart aria-hidden="true" className="size-4 text-heart" />
                            {t("home.ctaDonate")}
                        </Link>
                    </div>
                </div>

                <div aria-hidden="true" className="grid grid-cols-3 gap-3 sm:gap-5">
                    {DEMO_FRAMES.map(({ category, icon: Icon, className }) => (
                        <div key={category} className={className}>
                            <div className="frame-demo__photo">
                                <Icon className="size-7 sm:size-9" strokeWidth={1.6} />
                                <span className="px-1 text-center text-xs font-medium sm:text-sm">{t(`categories.${category}`)}</span>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
                <h2 className="sr-only">{t("home.featuresTitle")}</h2>
                <ul className="grid gap-4 sm:grid-cols-3">
                    {FEATURES.map(({ key, icon: Icon }) => (
                        <li key={key} className="rounded-2xl border border-line bg-surface p-6 backdrop-blur-sm">
                            <Icon aria-hidden="true" className="size-6 text-accent" />
                            <h3 className="mt-4 font-semibold">{t(`home.features.${key}.title`)}</h3>
                            <p className="mt-2 text-sm leading-relaxed text-fg-muted">{t(`home.features.${key}.body`)}</p>
                        </li>
                    ))}
                </ul>
            </section>
        </>
    );
}
