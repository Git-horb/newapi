const axios = require('axios');
const crypto = require('crypto');

const AES_KEY = Buffer.from('C5D58EF67A7584E4A29F6C35BBC4EB12', 'hex');
const MEDIA_API = 'https://media.savetube.vip/api';
const INFO_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
  'Origin': 'https://save-tube.com',
  'Referer': 'https://save-tube.com/'
};

const VIDEO_QUALITIES = [144, 240, 360, 480, 720, 1080, 1440, 2160];

// In-memory cache: videoId -> { info, expiresAt }
const infoCache = new Map();

function extractVideoId(url) {
  const match = url.match(/(?:v=|youtu\.be\/|shorts\/)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : url;
}

async function getCDN() {
  const { data } = await axios.get(`${MEDIA_API}/random-cdn`, { headers: HEADERS });
  return data.cdn;
}

function decrypt(encBase64) {
  const buf = Buffer.from(encBase64, 'base64');
  const iv = buf.slice(0, 16);
  const ciphertext = buf.slice(16);
  const decipher = crypto.createDecipheriv('aes-128-cbc', AES_KEY, iv);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return JSON.parse(decrypted.toString('utf8'));
}

async function getVideoInfo(url) {
  const videoId = extractVideoId(url);
  const cached = infoCache.get(videoId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.info;
  }

  const cdn = await getCDN();
  const { data } = await axios.post(`https://${cdn}/v2/info`, { url }, { headers: HEADERS });
  if (!data.status) throw new Error('Failed to fetch video info from CDN');
  const info = decrypt(data.data);
  info._cdn = cdn;

  infoCache.set(videoId, { info, expiresAt: Date.now() + INFO_CACHE_TTL_MS });
  return info;
}

async function getDownloadUrl(cdn, downloadType, quality, key) {
  const { data } = await axios.post(`https://${cdn}/download`, { downloadType, quality, key }, { headers: HEADERS });
  if (!data.status) throw new Error('Failed to get download URL from CDN');
  const dlUrl = data.data && data.data.downloadUrl;
  if (!dlUrl) throw new Error('CDN returned no download URL');
  return dlUrl;
}

async function saveTubeMp3(url) {
  if (!url) throw new Error('YouTube URL is required');

  const info = await getVideoInfo(url);
  const cdn = info._cdn;

  const audioFormat = Array.isArray(info.audio_formats) && info.audio_formats[0];
  if (!audioFormat) throw new Error('No audio format available for this video');

  const downloadUrl = audioFormat.url
    ? audioFormat.url
    : await getDownloadUrl(cdn, 'audio', audioFormat.quality, info.key);

  return {
    title: info.title,
    thumbnail: info.thumbnail,
    duration: info.durationLabel,
    downloadUrl,
    filename: `${info.titleSlug || info.title.replace(/[^\w\s-]/gi, '')}.mp3`
  };
}

async function saveTubeMp4(url) {
  if (!url) throw new Error('YouTube URL is required');

  const info = await getVideoInfo(url);
  const cdn = info._cdn;
  const slug = info.titleSlug || info.title.replace(/[^\w\s-]/gi, '');

  const rawFormats = Array.isArray(info.video_formats) ? info.video_formats : [];

  // Deduplicate by quality — prefer url:null (CDN-processed) over direct URL
  const seen = new Map();
  for (const f of rawFormats) {
    const q = f.quality;
    if (!seen.has(q) || (f.url === null && seen.get(q).url !== null)) {
      seen.set(q, f);
    }
  }

  // Sort descending by quality
  const uniqueFormats = [...seen.values()].sort((a, b) => b.quality - a.quality);

  if (uniqueFormats.length === 0) throw new Error('No video formats available for this video');

  // Resolve all download URLs in parallel
  const formats = await Promise.all(
    uniqueFormats.map(async (f) => {
      const downloadUrl = f.url
        ? f.url
        : await getDownloadUrl(cdn, 'video', f.quality, info.key);
      return {
        quality: `${f.quality}p`,
        label: f.label || `${f.quality}p`,
        downloadUrl,
        filename: `${slug}-${f.quality}p.mp4`
      };
    })
  );

  return {
    title: info.title,
    thumbnail: info.thumbnail,
    duration: info.durationLabel,
    formats
  };
}

module.exports = { saveTubeMp3, saveTubeMp4 };
