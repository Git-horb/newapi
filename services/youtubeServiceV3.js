const axios = require("axios");

const BASE = "https://www.clipto.com";
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Referer": BASE + "/media-downloader/youtube-downloader",
  "Origin": BASE,
  "Content-Type": "application/json"
};

const getBitrate = m => {
  const q = (m.quality || m.formatedQuality || "");
  const match = q.match(/\((\d+)kb/);
  return match ? parseInt(match[1]) : 0;
};

async function getCsrfToken() {
  const res = await axios.get(BASE + "/api/csrf", { headers: HEADERS, timeout: 10000 });
  const token = res.data?.csrfToken;
  if (!token) throw new Error("Failed to retrieve CSRF token");
  return token;
}

async function fetchYoutubeV3(url, baseUrl) {
  if (!url) throw new Error("URL is required");

  const csrfToken = await getCsrfToken();

  const res = await axios.post(
    BASE + "/api/youtube",
    { url },
    { headers: { ...HEADERS, "x-csrf-token": csrfToken }, timeout: 20000 }
  );

  const data = res.data;
  if (!data.success) throw new Error("Failed to retrieve video info");

  const medias = data.medias || [];
  const title = (data.title || "video").replace(/[^a-z0-9\s]/gi, "").trim();

  const proxyUrl = (cdnUrl, filename) =>
    `${baseUrl}/proxy?url=${encodeURIComponent(cdnUrl)}&filename=${encodeURIComponent(filename)}`;

  // All MP4 videos sorted highest quality first — prefer audio+video when duplicate heights exist
  const videoMap = new Map();
  medias
    .filter(m => m.type === "video" && m.ext === "mp4" && m.url)
    .forEach(m => {
      const h = m.height || 0;
      const existing = videoMap.get(h);
      if (!existing || m.is_audio) videoMap.set(h, m);
    });

  const videos = [...videoMap.values()]
    .sort((a, b) => (b.height || 0) - (a.height || 0))
    .map(m => ({
      quality: m.quality || m.formatedQuality,
      height: m.height,
      hasAudio: !!m.is_audio,
      url: proxyUrl(m.url, `${title}_${m.height}p.mp4`)
    }));

  // All M4A audio tracks sorted highest bitrate first
  const audio = medias
    .filter(m => m.type === "audio" && m.ext === "m4a" && m.url)
    .sort((a, b) => getBitrate(b) - getBitrate(a))
    .map(m => ({
      quality: m.quality || m.formatedQuality,
      url: proxyUrl(m.url, `${title}_${getBitrate(m)}kbps.m4a`)
    }));

  return {
    title: data.title,
    duration: data.duration,
    thumbnail: data.thumbnail,
    videos,
    audio
  };
}

module.exports = { fetchYoutubeV3 };
