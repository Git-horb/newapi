const axios = require("axios");

const VIDDOWN_PAGE = "https://www.viddown.net/download-vimeo-video";
const VIDDOWN_API = "https://api.viddown.net/vimeo/v1/getLoaderList";

let _cachedToken = null;
let _tokenExpiry = 0;

async function getAuthToken() {
  if (_cachedToken && Date.now() < _tokenExpiry) return _cachedToken;

  const res = await axios.get(VIDDOWN_PAGE, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
      "Accept": "text/html,application/xhtml+xml",
      "Accept-Language": "en-US,en;q=0.9",
      "Accept-Encoding": "identity",
    },
    timeout: 15000,
    maxRedirects: 5,
  });

  const setCookie = [].concat(res.headers["set-cookie"] || []).join("; ");
  const match = setCookie.match(/vid_down_dynamic_page_jwt=([^;]+)/);
  if (!match) throw new Error("Could not retrieve viddown auth token.");

  _cachedToken = decodeURIComponent(match[1]);
  _tokenExpiry = Date.now() + 90 * 60 * 1000;
  return _cachedToken;
}

function extractVideoId(url) {
  const match = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return match ? match[1] : null;
}

async function getVimeoVideo(url) {
  const videoId = extractVideoId(url);
  if (!videoId) throw new Error("Invalid Vimeo URL — could not extract video ID.");

  const token = await getAuthToken();

  const apiRes = await axios.post(
    VIDDOWN_API,
    { url: `https://vimeo.com/${videoId}` },
    {
      headers: {
        "Content-Type": "application/json",
        "Authorization": token,
        "access-from": "web",
        "accept-lang": "en",
        "Origin": "https://www.viddown.net",
        "Referer": "https://www.viddown.net/download-vimeo-video",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
      },
      timeout: 20000,
    }
  );

  const body = apiRes.data;
  if (body.state !== 0 || !body.data) {
    _cachedToken = null;
    throw new Error(body.msg || "viddown API returned an error.");
  }

  const data = body.data;
  const links = (data.links || [])
    .filter((l) => l.url && l.type === "video/mp4")
    .sort((a, b) => (b.height || 0) - (a.height || 0));

  const thumbnail =
    (data.thumbnails || []).sort((a, b) => (b.width || 0) - (a.width || 0))[0]?.link || null;

  return {
    id: videoId,
    title: data.title || "Untitled",
    description: data.description || null,
    uploader: data.author?.name || null,
    duration: data.duration || null,
    duration_show: data.durationShow || null,
    thumbnail,
    url: `https://vimeo.com/${videoId}`,
    formats: links.map((l) => ({
      quality: l.quality,
      size: l.size_short,
      url: l.url,
      filename: l.file_name,
    })),
  };
}

module.exports = { getVimeoVideo };
