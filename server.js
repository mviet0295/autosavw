const express = require('express');
const cors = require('cors');
const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const OUT_DIR = path.join(__dirname, 'downloads');
const FILE_TTL_MS = 15 * 60 * 1000; // Tự động xóa file tạm sau 15 phút

fs.mkdirSync(OUT_DIR, { recursive: true });

app.set('trust proxy', 1);
app.use(cors());
app.use(express.json());
app.use('/files', express.static(OUT_DIR, {
  setHeaders: (res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
}));

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'vanhoc12-ytdlp-audio-api' });
});

app.post('/convert', (req, res) => {
  const { url } = req.body || {};
  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'Thiếu URL cần chuyển đổi' });
  }

  let parsed;
  try {
    parsed = new URL(url.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return res.status(400).json({ error: 'URL không hợp lệ' });
    }
  } catch (e) {
    return res.status(400).json({ error: 'URL không hợp lệ' });
  }

  const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const outTemplate = path.join(OUT_DIR, `${id}.%(ext)s`);

  const args = [
    '-x',
    '--audio-format', 'mp3',
    '--audio-quality', '0',
    '--no-playlist',
    '--max-filesize', '50M',
    '-o', outTemplate,
    parsed.href
  ];

  execFile('yt-dlp', args, { timeout: 120000 }, (err, _stdout, stderr) => {
    if (err) {
      console.error('yt-dlp error:', stderr || err.message);
      return res.status(500).json({ error: 'Không thể tách MP3 từ link này' });
    }

    const mp3File = `${id}.mp3`;
    const mp3Path = path.join(OUT_DIR, mp3File);
    if (!fs.existsSync(mp3Path)) {
      return res.status(500).json({ error: 'Không tìm thấy file MP3 sau khi chuyển đổi' });
    }

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    return res.json({ url: `${baseUrl}/files/${mp3File}` });
  });
});

// Dọn dẹp file tạm định kỳ mỗi 5 phút để không đầy ổ cứng
setInterval(() => {
  const now = Date.now();
  fs.readdir(OUT_DIR, (err, files) => {
    if (err || !files) return;
    for (const file of files) {
      const fullPath = path.join(OUT_DIR, file);
      fs.stat(fullPath, (statErr, stats) => {
        if (!statErr && stats && now - stats.mtimeMs > FILE_TTL_MS) {
          fs.unlink(fullPath, () => {});
        }
      });
    }
  });
}, 5 * 60 * 1000);

app.listen(PORT, () => {
  console.log(`yt-dlp Audio API running on port ${PORT}`);
});
