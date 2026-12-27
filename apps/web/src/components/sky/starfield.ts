/**
 * Vẽ bầu trời sao lên canvas: sao lấp lánh (2 lớp gần/xa), bụi sao, sao băng.
 * Port từ portfolio (skill night-sky-background), thêm kiểm tra cho máy không hỗ trợ canvas 2D.
 * Không phụ thuộc framework. Trả về hàm dừng (huỷ vòng lặp và gỡ sự kiện).
 *
 *   const stop = startStarfield(canvas, { density: 1.5 });
 */

export type StarfieldOptions = {
    /** Hệ số số lượng sao và bụi sao */
    density?: number;
    /** Hệ số tốc độ trôi (0 = đứng yên, vẫn lấp lánh) */
    speed?: number;
    /** Hệ số độ sáng */
    brightness?: number;
    shootingStars?: boolean;
    /** Khoảng nghỉ giữa 2 sao băng [min, max], ms */
    shootingInterval?: [number, number];
    /** Màu sao, dạng "r,g,b" */
    colors?: string[];
};

type Star = {
    x: number;
    y: number;
    r: number;
    alpha: number;
    twinkleSpeed: number;
    phase: number;
    vx: number; // px / ms
    sprite: HTMLCanvasElement;
};

type ShootingStar = { x: number; y: number; vx: number; vy: number; life: number; maxLife: number };

const DEFAULT_COLORS = ["255,255,255", "220,232,255", "200,220,255", "255,244,220"];
const DUST_COLOR = "190,210,255";
const SPARE_HEIGHT = 120;

// Giữ nhẹ cho màn 4K dùng card đồ hoạ tích hợp
const MAX_PIXELS = 2_000_000; // canvas không vẽ quá số điểm ảnh này, rồi phóng lên cho vừa màn hình
const FRAME_TIME = 1000 / 30; // 30 hình/giây là đủ cho sao trôi chậm
const START_DELAY = 1500; // ms, trang mới mở thì sao đứng yên để máy lo hiện nội dung trước
const SCROLL_PAUSE = 160; // ms, đang cuộn thì không vẽ để máy dồn sức cho việc cuộn
const DUST_SPEED = 0.0025; // px / ms
const SPRITE_RADIUS = 16;

/** Vẽ sẵn một ngôi sao có quầng sáng, sau đó chỉ việc dán lại: nhanh hơn vẽ từng hình tròn */
const createSprite = (color: string): HTMLCanvasElement => {
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = SPRITE_RADIUS * 2;
    const ctx = sprite.getContext("2d");
    if (!ctx) return sprite;
    const grad = ctx.createRadialGradient(SPRITE_RADIUS, SPRITE_RADIUS, 0, SPRITE_RADIUS, SPRITE_RADIUS, SPRITE_RADIUS);
    grad.addColorStop(0, `rgba(${color},1)`);
    grad.addColorStop(0.26, `rgba(${color},0.95)`);
    grad.addColorStop(0.36, `rgba(${color},0.12)`);
    grad.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, SPRITE_RADIUS * 2, SPRITE_RADIUS * 2);
    return sprite;
};

const rand = (min: number, max: number) => Math.random() * (max - min) + min;

export const startStarfield = (canvas: HTMLCanvasElement, options: StarfieldOptions = {}): (() => void) => {
    const {
        density = 1,
        speed = 1,
        brightness = 1,
        shootingStars = true,
        shootingInterval = [4000, 9000],
        colors = DEFAULT_COLORS,
    } = options;

    const ctx = canvas.getContext("2d");
    if (!ctx) return () => {};

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0;
    let h = 0;
    let stars: Star[] = [];
    const dust = document.createElement("canvas"); // bụi sao: vẽ một lần, rồi chỉ trôi
    let dustX = 0;
    const sprites = (colors.length > 0 ? colors : DEFAULT_COLORS).map(createSprite);
    // sprites luôn có ít nhất 1 phần tử nên chỉ số ngẫu nhiên luôn hợp lệ
    const pickSprite = () => sprites[Math.floor(Math.random() * sprites.length)] as HTMLCanvasElement;
    const shooting: ShootingStar[] = [];
    let nextShootAt = performance.now() + rand(2500, 6000);
    let raf = 0;
    let last = performance.now();
    let clock = 0; // ms, chỉ chạy khi sao đang chuyển động nên dừng rồi chạy tiếp không bị giật độ sáng
    let pausedUntil = 0;

    const createStars = (): Star[] => {
        // Số sao theo diện tích màn hình, có giới hạn trên cho màn hình lớn
        const count = Math.round(Math.min(340, (w * h) / 4200) * density);
        return Array.from({ length: count }, () => {
            const near = Math.random() < 0.18; // sao "gần": to, sáng, trôi nhanh hơn → tạo chiều sâu
            return {
                x: Math.random() * w,
                y: Math.random() * h,
                r: near ? rand(0.9, 1.6) : rand(0.35, 0.9),
                alpha: near ? rand(0.65, 1) : rand(0.35, 0.8),
                twinkleSpeed: rand(0.6, 2.2),
                phase: Math.random() * Math.PI * 2,
                vx: near ? rand(0.012, 0.03) : rand(0.003, 0.01),
                sprite: pickSprite(),
            };
        });
    };

    const drawDust = (scale: number) => {
        dust.width = canvas.width;
        dust.height = canvas.height;
        const dustCtx = dust.getContext("2d");
        if (!dustCtx) return;
        dustCtx.scale(scale, scale);
        const count = Math.round(Math.min(600, (w * h) / 2600) * density);
        for (let i = 0; i < count; i++) {
            const r = rand(0.2, 0.5);
            dustCtx.fillStyle = `rgba(${DUST_COLOR},${rand(0.06, 0.26) * brightness})`;
            dustCtx.beginPath();
            dustCtx.arc(rand(r, w - r), Math.random() * h, r, 0, Math.PI * 2);
            dustCtx.fill();
        }
    };

    const resize = () => {
        w = window.innerWidth;
        // Phần dư che chỗ trống khi thanh địa chỉ trên điện thoại thu lại
        h = window.innerHeight + SPARE_HEIGHT;
        const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (w * h)));
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        stars = createStars();
        drawDust(scale);
    };

    const drawStars = (t: number) => {
        ctx.drawImage(dust, dustX, 0, w, h);
        if (dustX > 0) ctx.drawImage(dust, dustX - w, 0, w, h);
        for (const star of stars) {
            const twinkle = 0.55 + 0.45 * Math.sin(t * star.twinkleSpeed + star.phase);
            ctx.globalAlpha = Math.min(1, star.alpha * twinkle * brightness);
            const size = star.r * 3.3; // lõi sao chiếm khoảng 30% hình vẽ sẵn, còn lại là quầng sáng
            ctx.drawImage(star.sprite, star.x - size, star.y - size, size * 2, size * 2);
        }
        ctx.globalAlpha = 1;
    };

    const spawnShootingStar = () => {
        const angle = rand(Math.PI * 0.12, Math.PI * 0.28); // chéo xuống phải
        const v = rand(0.7, 1.1);
        shooting.push({
            x: rand(w * 0.05, w * 0.7),
            y: rand(0, h * 0.35),
            vx: Math.cos(angle) * v,
            vy: Math.sin(angle) * v,
            life: 0,
            maxLife: rand(700, 1200),
        });
    };

    const drawShootingStars = (dt: number) => {
        for (let i = shooting.length - 1; i >= 0; i--) {
            const s = shooting[i];
            if (!s) continue;
            s.life += dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            const p = s.life / s.maxLife;
            if (p >= 1) {
                shooting.splice(i, 1);
                continue;
            }
            const fade = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8; // hiện nhanh, mờ dần
            const tx = s.x - s.vx * 110;
            const ty = s.y - s.vy * 110;
            const grad = ctx.createLinearGradient(s.x, s.y, tx, ty);
            grad.addColorStop(0, `rgba(255,255,255,${Math.min(1, 0.9 * fade * brightness)})`);
            grad.addColorStop(1, "rgba(255,255,255,0)");
            ctx.strokeStyle = grad;
            ctx.lineWidth = 1.4;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(s.x, s.y);
            ctx.lineTo(tx, ty);
            ctx.stroke();
        }
    };

    const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        if (now < pausedUntil) {
            last = now; // đứng yên khi đang cuộn, cuộn xong trôi tiếp từ chỗ cũ
            return;
        }
        // - 2: khung hình của màn 60Hz / 144Hz không chia hết cho 30
        if (now - last < FRAME_TIME - 2) return;
        // dt: tốc độ trôi như nhau trên mọi màn hình; chặn 50ms để không nhảy khi quay lại tab
        const dt = Math.max(0, Math.min(now - last, 50));
        last = now;
        clock += dt;

        ctx.clearRect(0, 0, w, h);
        dustX = (dustX + DUST_SPEED * speed * dt) % w;
        for (const star of stars) {
            star.x += star.vx * speed * dt;
            if (star.x > w) star.x -= w;
        }
        drawStars(clock / 1000);

        if (shootingStars && now >= nextShootAt) {
            spawnShootingStar();
            nextShootAt = now + rand(shootingInterval[0], shootingInterval[1]);
        }
        drawShootingStars(dt);
    };

    const start = () => {
        cancelAnimationFrame(raf);
        if (reduceMotion) {
            ctx.clearRect(0, 0, w, h);
            drawStars(0);
            return;
        }
        last = performance.now();
        raf = requestAnimationFrame(frame);
    };

    const onScroll = () => {
        pausedUntil = performance.now() + SCROLL_PAUSE;
    };
    const onResize = () => {
        // Thanh địa chỉ ẩn/hiện khi cuộn: không rải lại sao, tránh bị giật
        if (window.innerWidth === w && window.innerHeight <= h && window.innerHeight > h - SPARE_HEIGHT * 2) return;
        resize();
        drawStars(clock / 1000); // đổi cỡ thì canvas trống; có thể chưa tới lúc chuyển động hoặc không chuyển động
    };
    const onVisibility = () => {
        if (document.hidden) cancelAnimationFrame(raf);
        else start();
    };

    resize();
    drawStars(0);
    const startTimer = reduceMotion ? undefined : setTimeout(start, START_DELAY);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
        clearTimeout(startTimer);
        cancelAnimationFrame(raf);
        window.removeEventListener("resize", onResize);
        window.removeEventListener("scroll", onScroll);
        document.removeEventListener("visibilitychange", onVisibility);
    };
};
