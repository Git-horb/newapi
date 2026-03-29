const { ytmp3, ytmp4 } = require("../services/ytmp3Service");

async function handleYtmp3(req, res) {
  const { url } = req.query;
  if (!url) {
    return res.status(400).json({ success: false, error: "Missing 'url' query parameter." });
  }

  try {
    const data = await ytmp3(url);
    res.json({ success: true, creator: "DavidXTech", data });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

async function handleYtmp4(req, res) {
  const { url, quality } = req.query;
  if (!url) {
    return res.status(400).json({ success: false, error: "Missing 'url' query parameter." });
  }

  try {
    const data = await ytmp4(url, quality || "720p");
    res.json({ success: true, creator: "DavidXTech", data });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

module.exports = { handleYtmp3, handleYtmp4 };
