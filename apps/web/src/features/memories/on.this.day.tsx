import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { localToday } from "../../lib/date";
import { MemoryFrame } from "../frames/memory.frame";
import { useOnThisDay } from "./memories.api";

const STORAGE_KEY = "memory.onThisDay.hidden";

function hiddenDate() {
    try {
        return localStorage.getItem(STORAGE_KEY);
    } catch {
        return null;
    }
}

/** "Ngày này năm xưa" trên đầu Tường. Bấm Ẩn thì hết ngày mới hiện lại. */
export function OnThisDay() {
    const { t } = useTranslation();
    const [today] = useState(() => localToday());
    const [hidden, setHidden] = useState(() => hiddenDate() === today);
    const { data } = useOnThisDay(today, !hidden);
    const items = data?.items ?? [];
    if (hidden || items.length === 0) return null;

    function hide() {
        setHidden(true);
        try {
            localStorage.setItem(STORAGE_KEY, today);
        } catch {
            // Không nhớ được thì lần tải trang sau hiện lại
        }
    }

    return (
        <section aria-labelledby="on-this-day" className="mb-10 rounded-2xl border border-line bg-surface p-4 sm:p-6">
            <div className="flex items-baseline justify-between gap-4">
                <h2 id="on-this-day" className="font-semibold">
                    {t("onThisDay.title")}
                </h2>
                <button
                    type="button"
                    onClick={hide}
                    className="shrink-0 rounded-md text-sm text-fg-muted underline-offset-4 hover:text-fg hover:underline"
                >
                    {t("onThisDay.hide")}
                </button>
            </div>
            <ul className="mt-4 flex gap-4 overflow-x-auto pb-2">
                {items.map(memory => (
                    <li key={memory.id} className="w-32 shrink-0 sm:w-36">
                        <Link to={`/m/${memory.id}`} className="block rounded-xl">
                            <MemoryFrame
                                frame={memory.frame}
                                title={memory.title}
                                date={memory.memoryDate}
                                photo={memory.thumbnail}
                                alt=""
                                sizes="150px"
                            />
                            <p className="mt-2 truncate text-sm font-semibold">{memory.title ?? t("memories.untitled")}</p>
                            <p className="text-xs text-fg-muted">
                                {t("onThisDay.yearsAgo", { count: Number(today.slice(0, 4)) - Number(memory.memoryDate.slice(0, 4)) })}
                            </p>
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}
