const axios = require("axios");

const INNERTUBE_KEY = "AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8";
const INNERTUBE_URL = `https://www.youtube.com/youtubei/v1/player?key=${INNERTUBE_KEY}`;

const VR_UA = "com.google.android.apps.youtube.vr.oculus/1.56.21 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip";
const VR_HEADERS = {
  "User-Agent": VR_UA,
  "Content-Type": "application/json",
  "X-Youtube-Client-Name": "28",
  "X-Youtube-Client-Version": "1.56.21"
};

const AUDIO_ITAG_QUALITY = {
  140: { label: "128kbps", ext: "m4a", priority: 1 },
  139: { label: "48kbps",  ext: "m4a", priority: 3 },
  251: { label: "128kbps", ext: "webm", priority: 2 },
  249: { label: "48kbps",  ext: "webm", priority: 4 }
};

let _visitorDataCache = null;
let _visitorDataExpiry = 0;

async function getVisitorData() {
  const now = Date.now();
  if (_visitorDataCache && now < _visitorDataExpiry) return _visitorDataCache;
  try {
    const r = await axios.get("https://www.youtube.com/", {
      headers: { "User-Agent": VR_UA },
      timeout: 10000
    });
    const m = r.data.match(/"visitorData":"([^"]+)"/);
    if (m) {
      _visitorDataCache = m[1];
      _visitorDataExpiry = now + 25 * 60 * 1000;
      return _visitorDataCache;
    }
  } catch (_) {}
  return null;
}

function extractVideoId(url) {
  const m = (url || "").match(/(?:v=|youtu\.be\/|shorts\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

function parseHeight(qualityLabel) {
  const m = (qualityLabel || "").match(/(\d+)p/);
  return m ? parseInt(m[1]) : 0;
}

async function fetchYoutubeSocialPlug(url, baseUrl) {
  if (!url) throw new Error("URL is required");

  const videoId = extractVideoId(url);
  if (!videoId) throw new Error("Invalid YouTube URL");

  const visitorData = await getVisitorData();

  const headers = { ...VR_HEADERS };
  if (visitorData) headers["X-Goog-Visitor-Id"] = visitorData;

  const res = await axios.post(
    INNERTUBE_URL,
    {
      videoId,
      context: {
        client: {
          clientName: "ANDROID_VR",
          clientVersion: "1.56.21",
          androidSdkVersion: 30,
          hl: "en",
          gl: "US",
          visitorData: visitorData || undefined
        }
      }
    },
    { headers, timeout: 15000 }
  );

  const playability = res.data?.playabilityStatus?.status;
  if (!playability || playability === "ERROR") {
    throw new Error(res.data?.playabilityStatus?.reason || "Video unavailable");
  }
  if (playability === "LOGIN_REQUIRED") {
    throw new Error("This video requires a YouTube account");
  }

  const details = res.data?.videoDetails || {};
  const title = (details.title || "video").replace(/[^a-z0-9\s]/gi, "").trim() || "video";
  const thumbnail =
    details.thumbnail?.thumbnails?.slice(-1)[0]?.url ||
    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  const duration = details.lengthSeconds || "";

  const proxyUrl = (cdnUrl, filename) =>
    `${baseUrl}/proxy?url=${encodeURIComponent(cdnUrl)}&filename=${encodeURIComponent(filename)}`;

  const adaptive = res.data?.streamingData?.adaptiveFormats || [];
  const combined = res.data?.streamingData?.formats || [];

  const seenQualities = new Set();
  const videos = adaptive
    .filter(f => f.mimeType?.includes("video") && f.url)
    .sort((a, b) => parseHeight(b.qualityLabel) - parseHeight(a.qualityLabel))
    .filter(f => {
      const key = f.qualityLabel + "_" + (f.mimeType?.includes("mp4") ? "mp4" : "webm");
      if (seenQualities.has(f.qualityLabel)) return false;
      if (!f.mimeType?.includes("mp4")) {
        const hasMp4 = adaptive.some(o => o.qualityLabel === f.qualityLabel && o.mimeType?.includes("mp4") && o.url);
        if (hasMp4) return false;
      }
      seenQualities.add(f.qualityLabel);
      return true;
    })
    .map(f => ({
      quality: f.qualityLabel,
      height: parseHeight(f.qualityLabel),
      hasAudio: false,
      url: proxyUrl(f.url, `${title}_${f.qualityLabel}.mp4`)
    }));

  const combinedStream = combined.find(f => f.url && (f.itag === 18 || f.itag === 22));
  if (combinedStream) {
    const q = combinedStream.qualityLabel || "360p";
    if (!seenQualities.has(q)) {
      videos.push({ quality: q, height: parseHeight(q), hasAudio: true, url: proxyUrl(combinedStream.url, `${title}_${q}_av.mp4`) });
    } else {
      const idx = videos.findIndex(v => v.quality === q);
      if (idx >= 0) videos[idx].hasAudio = true;
    }
  }

  const audio = adaptive
    .filter(f => f.mimeType?.includes("audio") && f.url && AUDIO_ITAG_QUALITY[f.itag])
    .sort((a, b) => (AUDIO_ITAG_QUALITY[a.itag]?.priority || 99) - (AUDIO_ITAG_QUALITY[b.itag]?.priority || 99))
    .map(f => {
      const q = AUDIO_ITAG_QUALITY[f.itag];
      return {
        quality: q.label,
        ext: q.ext,
        url: proxyUrl(f.url, `${title}_audio_${q.label}.${q.ext}`)
      };
    });

  return { title: details.title || title, duration: String(duration), thumbnail, videos, audio };
}

module.exports = { fetchYoutubeSocialPlug };
