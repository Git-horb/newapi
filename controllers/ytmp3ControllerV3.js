const { fetchYoutubeSocialPlug } = require("../services/youtubeServiceSocialPlug");

async function handleYtMp3V3(req, res) {
  const { url } = req.query;
  if (!url) {
    return res.status(400).json({ creator: "DavidXTech", success: false, error: "Missing 'url' query parameter." });
  }

  try {
    const baseUrl = `${req.protocol}://${req.get("host")}`;
    const { title, duration, thumbnail, audio } = await fetchYoutubeSocialPlug(url, baseUrl);
    if (!audio || audio.length === 0) {
      return res.status(404).json({ creator: "DavidXTech", success: false, error: "No audio track found for this video." });
    }
    res.json({ creator: "DavidXTech", success: true, data: { title, duration, thumbnail, audio } });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

module.exports = { handleYtMp3V3 };
