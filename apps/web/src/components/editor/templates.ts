import type { Locale } from "@memory/shared";

export const TEMPLATE_IDS = ["tech", "lesson", "trip", "sharing"] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

const block = (title: string, hint: string) => `<h2>${title}</h2><p>${hint}</p>`;
const list = (title: string, ...items: string[]) => `<h2>${title}</h2><ul>${items.map(item => `<li><p>${item}</p></li>`).join("")}</ul>`;

/** Dàn ý viết sẵn: chèn vào rồi thay phần gợi ý dưới mỗi tiêu đề */
export const TEMPLATES: Record<TemplateId, Record<Locale, string>> = {
    tech: {
        vi: [
            block("Vì sao mình mua nó", "Lúc đó mình đang cần gì?"),
            list("Thông tin", "Tên máy: ", "Mua ngày: ", "Giá: "),
            block("Lần đầu dùng", "Cảm giác khi mở hộp và những ngày đầu."),
            block("Kỷ niệm gắn với nó", "Chuyện mình nhớ nhất."),
        ].join(""),
        en: [
            block("Why I bought it", "What did I need back then?"),
            list("Details", "Model: ", "Bought on: ", "Price: "),
            block("First days", "How it felt to unbox and use it."),
            block("The memory it holds", "The story I remember most."),
        ].join(""),
    },
    lesson: {
        vi: [
            block("Chuyện gì đã xảy ra", "Kể ngắn gọn hoàn cảnh."),
            block("Mình đã sai ở đâu", "Hoặc điều mình từng hiểu nhầm."),
            block("Bài học", "Một câu mình muốn nhớ mãi."),
            list("Lần sau mình sẽ", "Việc 1", "Việc 2"),
        ].join(""),
        en: [
            block("What happened", "The situation, in short."),
            block("Where I went wrong", "Or what I used to misunderstand."),
            block("The lesson", "One sentence I want to remember."),
            list("Next time I will", "Step 1", "Step 2"),
        ].join(""),
    },
    trip: {
        vi: [
            list("Chuyến đi", "Đi đâu: ", "Đi cùng: ", "Mấy ngày: "),
            block("Khoảnh khắc đẹp nhất", "Chèn ảnh ở đây."),
            block("Món ăn đáng nhớ", "Ăn gì, ở đâu?"),
            block("Nếu được đi lại", "Mình sẽ làm khác điều gì?"),
        ].join(""),
        en: [
            list("The trip", "Where: ", "With: ", "How long: "),
            block("Best moment", "Add a picture here."),
            block("Food to remember", "What was it, and where?"),
            block("If I went again", "What would I do differently?"),
        ].join(""),
    },
    sharing: {
        vi: [
            block("Điều mình muốn kể", "Bắt đầu từ đâu cũng được."),
            block("Vì sao nó quan trọng với mình", "Cảm xúc của mình lúc đó."),
            "<blockquote><p>Một câu nói mình nhớ.</p></blockquote>",
            block("Gửi mình sau này", "Nhắn vài lời."),
        ].join(""),
        en: [
            block("What I want to tell", "Start anywhere."),
            block("Why it matters to me", "How I felt back then."),
            "<blockquote><p>A line I remember.</p></blockquote>",
            block("To my future self", "Leave a few words."),
        ].join(""),
    },
};
