const axios = require('axios');
const yts = require('yt-search');

const CONFIG = {
  audio: { ext: ["mp3", "m4a", "wav", "opus", "flac"], q: ["best", "320k", "128k"] },
  video: { ext: ["mp4"], q: ["144p", "240p", "360p", "480p", "720p", "1080p"] }
};

const headers = {
  accept: "application/json",
  "content-type": "application/json",
  "user-agent": "Mozilla/5.0 (Android)",
  referer: "https://ytmp3.gg/"
};

const poll = async (statusUrl) => {
  try {
    const { data } = await axios.get(statusUrl, { headers });
    if (data.status === "completed") return data;
    if (data.status === "failed") throw new Error(data.message || "Conversion failed");

    await new Promise(r => setTimeout(r, 2000));
    return poll(statusUrl);
  } catch (err) {
    throw new Error(`Polling failed: ${err.message}`);
  }
};

async function convertYouTube(url, format = "mp3", quality = "128k") {
  const type = Object.keys(CONFIG).find(k => CONFIG[k].ext.includes(format));
  if (!type) throw new Error(`Unsupported format: ${format}`);

  const allowedQualities = CONFIG[type].q;
  if (!allowedQualities.includes(quality)) {
    throw new Error(`Invalid quality for ${type}. Choose: ${allowedQualities.join(", ")}`);
  }

  const { data: meta } = await axios.get("https://www.youtube.com/oembed", {
    params: { url, format: "json" }
  });

  const payload = {
    url,
    os: "android",
    output: {
      type,
      format,
      ...(type === "video" && { quality })
    },
    ...(type === "audio" && { audio: { bitrate: quality } })
  };

  let downloadInit;
  try {
    downloadInit = await axios.post("https://hub.ytconvert.org/api/download", payload, { headers });
  } catch {
    downloadInit = await axios.post("https://api.ytconvert.org/api/download", payload, { headers });
  }

  const { data: initData } = downloadInit;
  if (!initData?.statusUrl) {
    throw new Error("No status URL received from converter");
  }

  const result = await poll(initData.statusUrl);

  return {
    title: meta.title,
    author: meta.author_name,
    duration: meta.duration || result.duration || "Unknown",
    thumbnail: meta.thumbnail_url || null,
    downloadUrl: result.downloadUrl,
    format,
    quality,
    filename: `${meta.title.replace(/[^\w\s-]/gi, '')}.${format}`
  };
}

async function ytmp3(url) {
  if (!url) throw new Error("YouTube URL is required");

  const result = await convertYouTube(url, "mp3", "128k");

  return {
    title: result.title,
    channel: result.author,
    duration: result.duration,
    thumbnail: result.thumbnail,
    downloadUrl: result.downloadUrl,
    filename: result.filename,
    quality: "128kbps"
  };
}

async function ytmp4(url, quality = "720p") {
  if (!url) throw new Error("YouTube URL is required");

  const result = await convertYouTube(url, "mp4", quality);

  return {
    title: result.title,
    channel: result.author,
    duration: result.duration,
    thumbnail: result.thumbnail,
    downloadUrl: result.downloadUrl,
    quality_list: {
      [quality]: {
        resolution: quality,
        url: result.downloadUrl
      }
    },
    filename: result.filename
  };
}

module.exports = { ytmp3, ytmp4, convertYouTube };
