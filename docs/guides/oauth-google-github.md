# Thiết lập đăng nhập Google và GitHub

Cần trước phần kiểm tay của Phase 1. Bạn tự làm trên trình duyệt, rồi tự dán Client ID và Client secret vào `apps/api/.env`.
**Không dán secret vào chat, không chụp màn hình có secret, không commit `.env`.**

## Callback URL của dự án

| Môi trường | Google                                                 | GitHub                                                 |
| ---------- | ------------------------------------------------------ | ------------------------------------------------------ |
| Máy dev    | `http://localhost:5173/api/auth/google/callback`       | `http://localhost:5173/api/auth/github/callback`       |
| Production | `https://memory.ifanit.io.vn/api/auth/google/callback` | `https://memory.ifanit.io.vn/api/auth/github/callback` |

Callback ở máy dev đi qua cổng 5173 (Vite) vì Vite chuyển tiếp `/api` sang API. Nhờ vậy cookie đăng nhập nằm cùng origin với web, giống production.
Mỗi nhà cung cấp chỉ cần **một** OAuth client chứa cả hai callback (D-027).

## A. Google (một OAuth client cho cả dev và production)

1. **Tạo project riêng.** Ở https://console.cloud.google.com, bấm nút tên project ở góc trên bên trái (cạnh chữ "Google Cloud")
   → hộp thoại **Select a project** → **New project** (góc trên bên phải hộp thoại).
   - Project name: `Memory` · Location: để **No organization** → **Create**.
   - Chờ khoảng 30 giây, bấm chuông thông báo → **Select project**. Nút góc trên bên trái phải ghi `Memory` thì mới làm tiếp.
   - Không dùng chung project cũ: màn hình đăng nhập Google hiện tên và thông tin của project.
2. **Mở Google Auth Platform.** Gõ `Google Auth Platform` vào ô Search ở giữa thanh trên cùng → chọn kết quả cùng tên
   (hoặc ☰ → **APIs & Services** → **OAuth consent screen**, trang này tự chuyển sang Google Auth Platform) → **Get started**.
3. **Trình hướng dẫn 4 bước:**
   - **App Information:** App name `Memory` · User support email: chọn email của bạn → **Next**.
   - **Audience:** chọn **External** → **Next**.
   - **Contact Information:** email của bạn → **Next**.
   - **Finish:** tick đồng ý _Google API Services: User Data Policy_ → **Continue** → **Create**.
4. **Branding** (menu trái):
   - **Không tải logo**: có logo thì Google bắt xác minh thương hiệu.
   - Application home page: `https://memory.ifanit.io.vn`
   - Application privacy policy link: `https://memory.ifanit.io.vn/privacy`
   - Application terms of service link: `https://memory.ifanit.io.vn/terms`
   - Authorized domains → **Add domain** → `ifanit.io.vn` → **Save**.
5. **Audience** (menu trái): Publishing status đang là **Testing** → mục **Test users** → **Add users** → email Google bạn dùng để thử → **Save**.
   Ở chế độ Testing chỉ test user đăng nhập được (tối đa 100 người). Phase 4 bấm **Publish app**.
6. **Data Access** (menu trái) → **Add or remove scopes** → tick `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`
   → **Update** → **Save**. Ba scope này không nhạy cảm nên không cần Google thẩm định.
7. **Clients** (menu trái) → **Create client**:
   - Application type: **Web application** · Name: `Memory Web`.
   - Authorized JavaScript origins: **để trống** (đăng nhập chạy ở server).
   - Authorized redirect URIs → **Add URI** hai lần, dán hai callback Google ở bảng trên → **Create**.
8. Hộp thoại hiện **Client ID** và **Client secret**: copy ngay. Google chỉ hiện secret đầy đủ lúc tạo; lỡ mất thì vào client đó **Add secret**.
   Không cần bấm Download JSON.
9. Dán vào `apps/api/.env`:
   ```
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   ```

Thay đổi trên Google Auth Platform có thể mất từ 5 phút tới vài giờ mới có hiệu lực.

## B. GitHub (một OAuth App, hai redirect URI)

Từ 08/2026 mỗi GitHub OAuth App nhận tối đa 10 redirect URI, nên không cần app riêng cho dev và production.

1. Mở https://github.com/settings/developers → **OAuth Apps** → **New OAuth App**.
2. Điền form **Register a new OAuth app**:
   - Application name: `Memory`
   - Homepage URL: `https://memory.ifanit.io.vn`
   - Application description (tuỳ, người dùng thấy khi đăng nhập): `Lưu giữ kỷ niệm thành tường ảnh có khung`
   - **Redirect URI** ô đầu: `http://localhost:5173/api/auth/github/callback`
   - Bấm **Add redirect URI** → ô thứ hai: `https://memory.ifanit.io.vn/api/auth/github/callback`
   - **Allow wildcard matching:** không tick (ở cả hai ô).
   - **Enable Device Flow:** không tick.
   - **Expire user access tokens:** để nguyên (đã tick). App chỉ dùng token một lần lúc đăng nhập.
   - **Register application**.
3. Trong trang của app: copy **Client ID** → bấm **Generate a new client secret** → copy secret ngay (chỉ hiện một lần).
4. Dán vào `apps/api/.env`:
   ```
   GITHUB_CLIENT_ID=...
   GITHUB_CLIENT_SECRET=...
   ```
5. Phase 4 (trước khi deploy): trong cùng app bấm **Generate a new client secret** thêm một lần, secret này chỉ đặt ở
   `/etc/memory/memory.env` trên VPS. Máy và VPS dùng secret khác nhau thì thu hồi được riêng từng cái.

App chỉ xin quyền `read:user` và `user:email` lúc đăng nhập; khi tạo OAuth App không cần chọn quyền.
Code luôn gửi `redirect_uri` đúng môi trường (thiếu tham số này GitHub dùng URI đầu tiên trong danh sách).

## C. Quyền admin

Thêm vào `apps/api/.env`: `ADMIN_EMAILS=<email-của-bạn>` (email đã xác minh của tài khoản Google hoặc GitHub; nhiều email thì ngăn cách bằng dấu phẩy).

## D. Lỡ lộ secret

- Google: Clients → chọn client → **Add secret** → cập nhật `.env` → tắt rồi xoá secret cũ.
- GitHub: trang OAuth App → **Generate a new client secret** → cập nhật `.env` → xoá secret cũ.
- Cập nhật `.env` (và `/etc/memory/memory.env` nếu là production) rồi khởi động lại API.
