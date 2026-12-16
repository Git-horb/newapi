const { fetchTikTokData } = require("../services/tiktokService");
const { cobaltOrFallback } = require("../services/cobaltService");

async function handleTikTokDownload(req, res) {
  try {
    const { url } = req.query;
    if (!url) {
      return res
        .status(400)
        .json({ success: false, error: "Missing 'url' query parameter." });
    }

    const data = await cobaltOrFallback(url, {}, () => fetchTikTokData(url));

    res.json({ success: true, creator: "DavidXTech", data });
  } catch (error) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: error.message });
  }
}

module.exports = { handleTikTokDownload };
