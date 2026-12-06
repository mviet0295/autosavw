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
app.use(cors({ origin: '*', methods: ['GET', 'POST', 'OPTIONS'] }));
app.options('*', cors());
app.use(express.json());
app.use('/files', express.static(OUT_DIR, {
  setHeaders: (res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
}));

const jobs = new Map();

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'vanhoc12-ytdlp-audio-api' });
});

app.get('/status/:id', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) {
    return res.status(404).json({ status: 'error', error: 'Không tìm thấy tác vụ chuyển đổi' });
  }
  return res.json(job);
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
  const baseUrl = `${req.protocol}://${req.get('host')}`;

  jobs.set(id, { status: 'processing', createdAt: Date.now() });

  const args = [
    '-f', 'bestaudio[ext=m4a]/bestaudio/best',
    '-x',
    '--audio-format', 'mp3',
    '--audio-quality', '5',
    '--no-playlist',
    '--no-warnings',
    '--geo-bypass',
    '--no-check-certificates',
    '--extractor-args', 'youtube:player_client=android,web',
    '--max-filesize', '50M',
    '-o', outTemplate,
    parsed.href
  ];

  execFile('yt-dlp', args, { timeout: 120000 }, (err, _stdout, stderr) => {
    if (err) {
      const detail = (stderr || err.message || '').split('\n').filter(Boolean).slice(-2).join(' ');
      console.error('yt-dlp error:', detail);
      jobs.set(id, {
        status: 'error',
        error: `Không thể tách MP3 từ link này (${detail.slice(0, 140)})`,
        createdAt: Date.now()
      });
      return;
    }

    const mp3File = `${id}.mp3`;
    const mp3Path = path.join(OUT_DIR, mp3File);
    if (!fs.existsSync(mp3Path)) {
      jobs.set(id, {
        status: 'error',
        error: 'Không tìm thấy file MP3 sau khi chuyển đổi',
        createdAt: Date.now()
      });
      return;
    }

    jobs.set(id, {
      status: 'done',
      url: `${baseUrl}/files/${mp3File}`,
      createdAt: Date.now()
    });
  });

  // Trả về jobId ngay lập tức (<50ms) để không bao giờ bị timeout / Failed to fetch
  return res.status(202).json({ jobId: id, status: 'processing' });
});

// Dọn dẹp file tạm và job cũ định kỳ mỗi 5 phút để không đầy ổ cứng
setInterval(() => {
  const now = Date.now();
  for (const [jid, job] of jobs.entries()) {
    if (now - (job.createdAt || 0) > FILE_TTL_MS) {
      jobs.delete(jid);
    }
  }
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
