const { getVimeoVideo } = require("../services/vimeoService");

async function handleVimeoDownload(req, res) {
  const { url } = req.query;
  if (!url) {
    return res.status(400).json({ success: false, creator: "DavidXTech", error: "Missing 'url' query parameter." });
  }

  try {
    const data = await getVimeoVideo(url);
    res.json({
      success: true,
      creator: "DavidXTech",
      data,
    });
  } catch (err) {
    res.status(500).json({ success: false, creator: "DavidXTech", error: err.message });
  }
}

module.exports = { handleVimeoDownload };
