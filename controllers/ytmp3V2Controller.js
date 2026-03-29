const { ytmp3V2, ytmp4V2 } = require("../services/ytmp3V2Service");

async function handleYtmp3V2(req, res) {
  const { url } = req.query;
  if (!url) {
    return res.status(400).json({ success: false, error: "Missing 'url' query parameter." });
  }

  try {
    const data = await ytmp3V2(url);
    res.json({ success: true, creator: "DavidXTech", data });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

async function handleYtmp4V2(req, res) {
  const { url, quality } = req.query;
  if (!url) {
    return res.status(400).json({ success: false, error: "Missing 'url' query parameter." });
  }

  try {
    const data = await ytmp4V2(url, quality || "720p");
    res.json({ success: true, creator: "DavidXTech", data });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

module.exports = { handleYtmp3V2, handleYtmp4V2 };
