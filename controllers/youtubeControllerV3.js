const { fetchYoutubeSocialPlug } = require("../services/youtubeServiceSocialPlug");

async function handleYoutubeDownloadV3(req, res) {
  const { url } = req.query;
  if (!url) {
    return res.status(400).json({ creator: "DavidXTech", success: false, error: "Missing 'url' query parameter." });
  }

  try {
    const baseUrl = `${req.protocol}://${req.get("host")}`;
    const { title, duration, thumbnail, videos } = await fetchYoutubeSocialPlug(url, baseUrl);
    res.json({ creator: "DavidXTech", success: true, data: { title, duration, thumbnail, videos } });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

module.exports = { handleYoutubeDownloadV3 };
