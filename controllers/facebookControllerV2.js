const { fetchFacebookV2 } = require("../services/facebookServiceV2");

async function handleFacebookDownloadV2(req, res) {
  const { url } = req.query;
  if (!url) {
    return res.status(400).json({ creator: "DavidXTech", success: false, error: "Missing 'url' query parameter." });
  }

  try {
    const data = await fetchFacebookV2(url);
    res.json({ creator: "DavidXTech", success: true, data });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

module.exports = { handleFacebookDownloadV2 };
