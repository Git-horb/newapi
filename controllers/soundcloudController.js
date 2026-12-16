const { fetchSoundcloudData } = require("../services/soundcloudService");
const { cobaltOrFallback } = require("../services/cobaltService");

async function handleSoundcloudDownload(req, res) {
  const { url } = req.query;

  if (!url) {
    return res.status(400).json({ creator: "DavidXTech", error: "Missing 'url' query parameter." });
  }

  try {
    const result = await cobaltOrFallback(url, { downloadMode: "audio" }, () => fetchSoundcloudData(url));
    res.json({ success: true, creator: "DavidXTech", data: result });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

module.exports = { handleSoundcloudDownload };
