const { fetchSpotify } = require("../services/spotifyService");

async function handleSpotifyDownload(req, res) {
  const { url } = req.query;
  if (!url) {
    return res
      .status(400)
      .json({ success: false, error: "Missing 'url' query parameter." });
  }

  try {
    const downloadUrl = await fetchSpotify(url);
    res.json({ success: true, creator: "DavidXTech", data: { url: downloadUrl } });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

module.exports = { handleSpotifyDownload };
