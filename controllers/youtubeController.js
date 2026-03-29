const { fetchYouTubeData } = require("../services/youtubeService");
const axios = require("axios");

const API_HOST = 'p.savenow.to';
const PROGRESS_PATH = '/api/progress';

const HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    'Referer': 'https://video-download-api.com/',
    'Accept': 'application/json, text/javascript, */*'
};

async function pollDownloadUrl(jobId) {
    let attempts = 0;
    const maxAttempts = 30; // 60 seconds max
    
    while (attempts < maxAttempts) {
        const response = await axios.get(`https://${API_HOST}${PROGRESS_PATH}?id=${jobId}`, { headers: HEADERS });
        
        const progressRes = response.data;
        if (progressRes.success && progressRes.progress === 1000) {
            return progressRes.download_url;
        }
        
        if (progressRes.success === false) {
            throw new Error(progressRes.text || "Progress tracking failed");
        }

        await new Promise(r => setTimeout(r, 2000));
        attempts++;
    }
    throw new Error("Download timeout");
}

async function handleYouTubeMP4(req, res) {
  try {
    const { url } = req.query;
    if (!url) {
      return res.status(400).json({ creator: "DavidXTech", success: false, error: "Missing 'url' query parameter." });
    }

    const data = await fetchYouTubeData(url, "video");
    const media = data.medias[0];

    const initialRes = await axios.get(media.mediaUrl, { headers: HEADERS });
    if (!initialRes.data.success) {
        throw new Error(initialRes.data.text || "Download request failed");
    }

    const finalUrl = await pollDownloadUrl(initialRes.data.id);
    media.mediaUrl = finalUrl;

    res.json({ success: true, creator: "DavidXTech", data });
  } catch (error) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: error.message });
  }
}

async function handleYouTubeMP3(req, res) {
  try {
    const { url } = req.query;
    if (!url) {
      return res.status(400).json({ creator: "DavidXTech", success: false, error: "Missing 'url' query parameter." });
    }

    const data = await fetchYouTubeData(url, "audio");
    const media = data.medias[0];

    const initialRes = await axios.get(media.mediaUrl, { headers: HEADERS });
    if (!initialRes.data.success) {
        throw new Error(initialRes.data.text || "Download request failed");
    }

    const finalUrl = await pollDownloadUrl(initialRes.data.id);
    media.mediaUrl = finalUrl;

    res.json({ success: true, creator: "DavidXTech", data });
  } catch (error) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: error.message });
  }
}

module.exports = { handleYouTubeMP4, handleYouTubeMP3 };
