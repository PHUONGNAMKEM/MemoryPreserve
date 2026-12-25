import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { startStarfield, type StarfieldOptions } from "./starfield";

function Starfield({ options }: { options?: StarfieldOptions }) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    // options chỉ đọc 1 lần lúc bắt đầu; muốn đổi khi đang chạy thì đổi key của component
    const optionsRef = useRef(options);

    useEffect(() => {
        if (!canvasRef.current) return;
        return startStarfield(canvasRef.current, optionsRef.current);
    }, []);

    return <canvas ref={canvasRef} aria-hidden="true" className="sky" />;
}

type StarfieldBackgroundProps = {
    /** Chỉ vẽ khi true, ví dụ active={theme === "night"} */
    active?: boolean;
    options?: StarfieldOptions;
};

/** Nền trời sao phía sau toàn bộ giao diện. Gắn 1 lần ở gốc app; portal vào body nên đặt đâu cũng được. */
export function StarfieldBackground({ active = true, options }: StarfieldBackgroundProps) {
    if (!active) return null;
    return createPortal(<Starfield options={options} />, document.body);
}
