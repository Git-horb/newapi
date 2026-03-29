const { fetchSoundcloudData } = require("../services/soundcloudService");

async function handleSoundcloudDownload(req, res) {
  const { url } = req.query;

  if (!url) {
    return res.status(400).json({ creator: "DavidXTech", error: "Missing 'url' query parameter." });
  }

  try {
    const result = await fetchSoundcloudData(url);
    res.json({ success: true, creator: "DavidXTech", data: result });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

module.exports = { handleSoundcloudDownload };
