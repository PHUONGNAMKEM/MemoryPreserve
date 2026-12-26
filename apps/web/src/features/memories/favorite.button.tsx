import { Heart } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useToggleFavorite } from "./memories.api";

/** Nút tim đánh dấu yêu thích (chỉ mình chủ kỷ niệm thấy, không liên quan tới tim của cộng đồng) */
export function FavoriteButton({ id, isFavorite, className = "" }: { id: string; isFavorite: boolean; className?: string }) {
    const { t } = useTranslation();
    const toggle = useToggleFavorite();
    const label = t(isFavorite ? "memories.unfavorite" : "memories.favorite");
    return (
        <button
            type="button"
            aria-pressed={isFavorite}
            aria-label={label}
            title={label}
            onClick={() => toggle.mutate({ id, isFavorite: !isFavorite })}
            className={`inline-flex size-10 items-center justify-center rounded-full transition ${className}`}
        >
            <Heart aria-hidden="true" className={`size-5 ${isFavorite ? "fill-heart text-heart" : ""}`} />
        </button>
    );
}
