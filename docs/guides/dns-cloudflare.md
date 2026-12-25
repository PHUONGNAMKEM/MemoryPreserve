# Trỏ memory.ifanit.io.vn về VPS (Cloudflare)

Làm ngay trước khi deploy ở Phase 4: certbot cần DNS trỏ đúng thì mới cấp được chứng chỉ HTTPS.

1. Đăng nhập https://dash.cloudflare.com → chọn domain **ifanit.io.vn** → **DNS** → **Records** → **Add record**.
2. Điền:

   | Trường       | Giá trị                                                 |
   | ------------ | ------------------------------------------------------- |
   | Type         | `A`                                                     |
   | Name         | `memory`                                                |
   | IPv4 address | IP của VPS (ghi trong server-inventory.md trên máy bạn) |
   | Proxy status | **DNS only** (đám mây xám)                              |
   | TTL          | Auto                                                    |

3. **Save**.
4. Kiểm tra trong PowerShell (có thể mất vài phút):
   ```powershell
   nslookup memory.ifanit.io.vn 1.1.1.1
   ```
   Kết quả phải ra đúng IP của VPS.

## Vì sao như vậy

- **Chỉ cần một bản ghi A:** web, API và ảnh đều đi qua cùng domain trên VPS (D-004). Không dùng Vercel nên không cần CNAME.
- **Đám mây xám (DNS only):** certbot trên VPS xin chứng chỉ Let's Encrypt qua HTTP; cách này giống các subdomain khác của bạn.
  Nếu sau này bật proxy của Cloudflare (đám mây cam) thì phải đặt SSL/TLS mode **Full (strict)** và vẫn giữ chứng chỉ trên VPS.
