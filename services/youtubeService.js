const axios = require("axios");

const API_HOST = 'p.savenow.to';
const DOWNLOAD_PATH = '/ajax/download.php';
const API_KEY = 'dfcb6d76f2f6a9894gjkege8a4ab232222';

async function fetchYouTubeData(url, mode = "video") {
  if (!url || typeof url !== "string") {
    throw new Error("A valid YouTube URL must be provided");
  }

  const videoId = extractVideoId(url);
  if (!videoId) {
    throw new Error("Invalid YouTube URL");
  }

  try {
    const isAudio = mode === "audio";
    const format = isAudio ? 'mp3' : '720';
    
    return {
        type: isAudio ? "audio" : "video",
        id: videoId,
        url: url,
        thumbnail: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
        title: "YouTube Media",
        medias: [
            {
                format: isAudio ? "320kbps" : "720p",
                type: isAudio ? "audio" : "video",
                mediaUrl: `https://${API_HOST}${DOWNLOAD_PATH}?apikey=${API_KEY}&format=${format}&url=${encodeURIComponent(url)}`,
                ext: isAudio ? "mp3" : "mp4",
                formatId: format
            }
        ]
    };
  } catch (err) {
    console.error("YouTube Service Error:", err);
    throw new Error(`Failed to fetch YouTube ${mode} data: ` + err.message);
  }
}

function extractVideoId(url) {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/)([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

module.exports = { fetchYouTubeData };
