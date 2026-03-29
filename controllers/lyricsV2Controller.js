const { searchLyricsV2 } = require("../services/lyricsV2Service");

async function handleLyricsV2Search(req, res) {
  const { q } = req.query;
  if (!q) {
    return res.status(400).json({
      creator: "DavidXTech",
      success: false,
      error: "Missing 'q' query parameter.",
    });
  }

  try {
    const result = await searchLyricsV2(q);
    res.json({ success: true, creator: "DavidXTech", data: result });
  } catch (err) {
    res.status(500).json({
      creator: "DavidXTech",
      success: false,
      error: err.message,
    });
  }
}

module.exports = { handleLyricsV2Search };
