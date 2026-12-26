import type { FrameConfig } from "@memory/shared";
import { useId, type ReactNode } from "react";
import { chip } from "./editor.styles";

/** Mỗi tab nhận khung đang chỉnh và báo lại phần vừa đổi; `undefined` = bỏ phần chỉnh, quay về theo mẫu */
export type FrameTabProps = {
    frame: FrameConfig;
    change: (part: Partial<FrameConfig>) => void;
};

type ChoicesProps<T extends string> = {
    legend: string;
    options: { value: T; label: string }[];
    value: T;
    onChange: (value: T) => void;
};

/** Nhóm nút chọn một, dùng radio thật nên phím mũi tên chạy sẵn */
export function Choices<T extends string>({ legend, options, value, onChange }: ChoicesProps<T>) {
    const name = useId();
    return (
        <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-semibold">{legend}</legend>
            <div className="flex flex-wrap gap-2">
                {options.map(option => (
                    <label key={option.value} className={chip(option.value === value)}>
                        <input
                            type="radio"
                            name={name}
                            className="sr-only"
                            checked={option.value === value}
                            onChange={() => onChange(option.value)}
                        />
                        {option.label}
                    </label>
                ))}
            </div>
        </fieldset>
    );
}

export function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (color: string) => void }) {
    return (
        <label className="inline-flex items-center gap-2 text-sm">
            <input
                type="color"
                value={value}
                onChange={event => onChange(event.target.value)}
                className="size-9 cursor-pointer rounded-lg border border-line bg-transparent p-0.5"
            />
            {label}
        </label>
    );
}

export const Section = ({ children }: { children: ReactNode }) => <div className="space-y-6">{children}</div>;
