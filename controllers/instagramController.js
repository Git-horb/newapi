const { fetchInstagram } = require("../services/instagramService");

async function handleInstagramDownload(req, res) {
  const { url } = req.query;
  if (!url) {
    return res.status(400).json({ creator: "DavidXTech", success: false, error: "Missing 'url' query parameter." });
  }

  try {
    const downloadUrl = await fetchInstagram(url);
    res.json({ success: true, creator: "DavidXTech", data: { url: downloadUrl } });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

module.exports = { handleInstagramDownload };
