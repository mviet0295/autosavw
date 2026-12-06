# yt-dlp Audio Converter API (Cách B)

Thư mục này chứa mã nguồn server Node.js + `yt-dlp` + `ffmpeg` giúp tự động chuyển link YouTube, TikTok, SoundCloud... sang file `.mp3` cho mục **Nhạc Của Bạn**.

## 1. Chạy thử trên máy tính cá nhân (Local)
Yêu cầu: Đã cài `Node.js`, `yt-dlp`, `ffmpeg`.
```bash
cd backend/ytdlp-api
npm install
npm start
```
API chạy tại: `http://localhost:3000/convert`

## 2. Deploy lên mạng (Render - Miễn phí)
1. Đẩy thư mục `backend/ytdlp-api` lên GitHub.
2. Vào **Render** (`render.com`) -> **New +** -> **Web Service** -> chọn repo GitHub.
3. Cấu hình:
   - **Root Directory**: `backend/ytdlp-api`
   - **Language / Environment**: `Docker`
   - **Instance Type**: `Free`
4. Bấm **Create Web Service**.
5. Khi xong, Render sẽ cấp URL HTTPS (ví dụ: `https://vanhoc12-ytdlp.onrender.com`).
   Endpoint chuyển đổi của bạn là: `https://vanhoc12-ytdlp.onrender.com/convert`

## 3. Gắn URL API vào Web để chạy tự động 100%
Mở file `web/js/app.js`, tìm dòng:
```js
const DEFAULT_MY_MUSIC_API_URL = '';
```
Sửa thành:
```js
const DEFAULT_MY_MUSIC_API_URL = 'https://vanhoc12-ytdlp.onrender.com/convert';
```
Sau đó tăng `CACHE_NAME` trong `web/sw.js` lên 1 số mới rồi deploy lại thư mục `web/`.
