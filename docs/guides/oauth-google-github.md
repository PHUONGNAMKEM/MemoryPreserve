# Thiết lập đăng nhập Google và GitHub

Cần trước phần kiểm tay của Phase 1. Bạn tự làm trên trình duyệt, rồi tự dán Client ID và Client secret vào `apps/api/.env`.
**Không dán secret vào chat, không chụp màn hình có secret, không commit `.env`.**

## Callback URL của dự án

| Môi trường | Google                                                 | GitHub                                                 |
| ---------- | ------------------------------------------------------ | ------------------------------------------------------ |
| Máy dev    | `http://localhost:5173/api/auth/google/callback`       | `http://localhost:5173/api/auth/github/callback`       |
| Production | `https://memory.ifanit.io.vn/api/auth/google/callback` | `https://memory.ifanit.io.vn/api/auth/github/callback` |

Callback ở máy dev đi qua cổng 5173 (Vite) vì Vite chuyển tiếp `/api` sang API. Nhờ vậy cookie đăng nhập nằm cùng origin với web, giống production.

## A. Google (một OAuth client dùng cho cả dev và production)

1. Mở https://console.cloud.google.com/ → chọn project có sẵn hoặc **New project** (ví dụ tên `Memory`).
2. Menu ☰ → **Google Auth Platform** (tên cũ: OAuth consent screen). Lần đầu bấm **Get started**:
   - **App information:** App name `Memory`, User support email là email của bạn.
   - **Audience:** chọn **External**.
   - **Contact information:** email của bạn → đồng ý chính sách → **Create**.
3. **Branding** (menu trái):
   - Application home page: `https://memory.ifanit.io.vn`
   - Privacy policy: `https://memory.ifanit.io.vn/privacy` · Terms of service: `https://memory.ifanit.io.vn/terms`
   - Authorized domains: `ifanit.io.vn` → **Save**.
4. **Data Access** → **Add or remove scopes** → tick `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile` → **Update** → **Save**.
   Ba scope này không nhạy cảm nên không cần Google thẩm định.
5. **Audience**: trạng thái đang là **Testing** → **Add users** → thêm email Google bạn dùng để thử (tối đa 100 người).
   Khi ra mắt (Phase 4) bấm **Publish app** để ai cũng đăng nhập được.
6. **Clients** → **Create client**:
   - Application type: **Web application** · Name: `Memory Web`.
   - Authorized JavaScript origins: không bắt buộc với luồng đăng nhập phía server; có thể để trống.
   - Authorized redirect URIs: thêm **cả hai** callback Google ở bảng trên.
   - **Create** → copy **Client ID** và **Client secret** ngay. Google có thể chỉ hiện secret đầy đủ một lần;
     mất thì vào client đó tạo secret mới.
7. Dán vào `apps/api/.env`:
   ```
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   ```

## B. GitHub (hai OAuth App: dev và production)

Mỗi GitHub OAuth App chỉ nhận **một** callback URL, và host phải khớp. Vì vậy cần 2 app.

1. Mở https://github.com/settings/developers → **OAuth Apps** → **New OAuth App**.
2. App cho máy dev:
   - Application name: `Memory (dev)`
   - Homepage URL: `http://localhost:5173`
   - Authorization callback URL: `http://localhost:5173/api/auth/github/callback`
   - Không tick **Enable Device Flow** → **Register application**.
3. Trong trang của app: copy **Client ID** → bấm **Generate a new client secret** → copy secret ngay (chỉ hiện một lần).
4. Dán vào `apps/api/.env`:
   ```
   GITHUB_CLIENT_ID=...
   GITHUB_CLIENT_SECRET=...
   ```
5. App production (làm ở Phase 4, trước khi deploy): giống bước 2–3 với
   Application name `Memory`, Homepage `https://memory.ifanit.io.vn`,
   callback `https://memory.ifanit.io.vn/api/auth/github/callback`.
   Bộ ID/secret này đặt trong `/etc/memory/memory.env` trên VPS, không đặt ở máy.

App chỉ xin quyền `read:user` và `user:email` lúc đăng nhập; khi tạo OAuth App không cần chọn quyền.

## C. Quyền admin

Thêm vào `apps/api/.env`: `ADMIN_EMAILS=<email-của-bạn>` (email đã xác minh của tài khoản Google hoặc GitHub; nhiều email thì ngăn cách bằng dấu phẩy).

## D. Lỡ lộ secret

- Google: Clients → chọn client → thêm secret mới → xoá secret cũ.
- GitHub: trang OAuth App → **Generate a new client secret** → xoá secret cũ.
- Cập nhật `.env` (và `/etc/memory/memory.env` nếu là production) rồi khởi động lại API.
