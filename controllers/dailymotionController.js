const { fetchDailymotionData } = require("../services/dailymotionService");
const { cobaltOrFallback } = require("../services/cobaltService");

async function handleDailymotionDownload(req, res) {
  const { url } = req.query;
  if (!url) {
    return res
      .status(400)
      .json({ success: false, error: "Missing 'url' query parameter." });
  }

  try {
    const data = await cobaltOrFallback(url, {}, () => fetchDailymotionData(url));
    res.json({ success: true, creator: "DavidXTech", data });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

module.exports = { handleDailymotionDownload };
