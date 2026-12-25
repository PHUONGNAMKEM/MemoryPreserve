// Chạy trong <head>, trước khi trang được vẽ: áp theme và ngôn ngữ đã lưu để không bị nháy màn hình.
// Khoá localStorage phải khớp với src/features/theme/theme.storage.ts và src/i18n/index.ts.
(function () {
    var root = document.documentElement;
    try {
        root.dataset.theme = localStorage.getItem("memory.theme") === "light" ? "light" : "night";
        var lang = localStorage.getItem("memory.lang");
        if (lang === "vi" || lang === "en") root.lang = lang;
    } catch {
        root.dataset.theme = "night";
    }
})();
