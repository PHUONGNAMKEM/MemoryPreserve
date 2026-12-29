import type { ReactNode } from "react";

/** Một mục trong trang cài đặt */
export function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="mt-10 border-t border-line pt-6">
            <h2 className="text-lg font-semibold">{title}</h2>
            {children}
        </section>
    );
}
