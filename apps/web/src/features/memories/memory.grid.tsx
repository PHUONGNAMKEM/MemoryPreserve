import { useEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { buttonStyles } from "../../components/ui/button.styles";
import { errorText } from "../../lib/error.text";

const GRID = "grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4";

export function MemoryGrid({ children }: { children: ReactNode }) {
    return <ul className={GRID}>{children}</ul>;
}

/** Khung giữ chỗ lúc tải: cùng lưới, cùng tỉ lệ nên trang không nhảy khi có dữ liệu */
export function MemoryGridSkeleton({ count = 8 }: { count?: number }) {
    const { t } = useTranslation();
    return (
        <div role="status" aria-label={t("common.loading")} className={GRID}>
            {Array.from({ length: count }, (_, index) => (
                <div key={index} className="animate-pulse motion-reduce:animate-none">
                    <div className="aspect-4/5 rounded-xl bg-surface-strong" />
                    <div className="mt-3 h-4 w-3/4 rounded bg-surface-strong" />
                    <div className="mt-2 h-3 w-1/2 rounded bg-surface-strong" />
                </div>
            ))}
        </div>
    );
}

type LoadMoreProps = {
    hasMore: boolean;
    loading: boolean; /** Lỗi khi tải trang sau, null nếu không lỗi */
    error: unknown;
    onLoadMore: () => void;
};

/** Cuộn gần tới cuối thì tự tải trang sau; vẫn là nút thật để dùng được bằng bàn phím */
export function LoadMore({ hasMore, loading, error, onLoadMore }: LoadMoreProps) {
    const { t } = useTranslation();
    const failed = Boolean(error);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const loadRef = useRef(onLoadMore);
    useEffect(() => {
        loadRef.current = onLoadMore;
    }, [onLoadMore]);

    useEffect(() => {
        const button = buttonRef.current;
        // Vừa lỗi thì chờ người dùng bấm, nếu không sẽ thử lại liên tục
        if (!button || loading || failed || typeof IntersectionObserver === "undefined") return;
        const observer = new IntersectionObserver(entries => entries.some(entry => entry.isIntersecting) && loadRef.current(), {
            rootMargin: "600px",
        });
        observer.observe(button);
        return () => observer.disconnect();
    }, [hasMore, loading, failed]);

    if (!hasMore) return null;
    return (
        <div className="mt-10 text-center">
            {failed ? (
                <p role="alert" className="mb-3 text-sm text-heart">
                    {errorText(error, t)}
                </p>
            ) : null}
            <button ref={buttonRef} type="button" disabled={loading} onClick={onLoadMore} className={buttonStyles.secondary}>
                {loading ? t("common.loading") : t("wall.loadMore")}
            </button>
        </div>
    );
}
