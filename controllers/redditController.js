const redditDownloader = require("../services/redditService");
const { cobaltOrFallback } = require("../services/cobaltService");

async function handleRedditDownload(req, res) {
  const { url } = req.query;
  if (!url) {
    return res.status(400).json({ creator: "DavidXTech", error: "Missing 'url' query parameter." });
  }

  try {
    const result = await cobaltOrFallback(url, {}, () => redditDownloader(url));
    res.json({ success: true, creator: "DavidXTech", data: result });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

module.exports = { handleRedditDownload };
