const { searchSpotifyV2, downloadSpotifyV2 } = require("../services/spotifyV2Service");

async function handleSpotifyV2Search(req, res) {
  const { q } = req.query;
  if (!q) {
    return res.status(400).json({ success: false, error: "Missing 'q' query parameter." });
  }
  try {
    const results = await searchSpotifyV2(q);
    res.json({ success: true, creator: "DavidXTech", data: results });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

async function handleSpotifyV2Download(req, res) {
  const { url } = req.query;
  if (!url) {
    return res.status(400).json({ success: false, error: "Missing 'url' query parameter." });
  }
  try {
    const data = await downloadSpotifyV2(url);
    const host = `${req.protocol}://${req.get("host")}`;

    if (data.url) {
      const meta     = data.metadata || {};
      const artist   = meta.artist || "";
      const title    = meta.title  || "track";
      const filename = `${artist ? artist + " - " : ""}${title}.mp3`.replace(/[^\w\s.-]/g, "").trim();
      data.proxyDownload = `${host}/proxy?url=${encodeURIComponent(data.url)}&filename=${encodeURIComponent(filename)}`;
    }

    res.json({ success: true, creator: "DavidXTech", data });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

module.exports = { handleSpotifyV2Search, handleSpotifyV2Download };
