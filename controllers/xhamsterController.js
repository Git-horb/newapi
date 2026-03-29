const { searchXhamster, downloadXhamster } = require("../services/xhamsterService");

function buildProxy(host, url, filename) {
  return `${host}/proxy?url=${encodeURIComponent(url)}&filename=${encodeURIComponent(filename)}`;
}

async function handleXhamsterSearch(req, res) {
  const { q } = req.query;
  if (!q) {
    return res
      .status(400)
      .json({ success: false, error: "Missing 'q' query parameter." });
  }

  try {
    const results = await searchXhamster(q);
    res.json({ success: true, creator: "DavidXTech", data: results });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

async function handleXhamsterDownload(req, res) {
  const { url } = req.query;
  if (!url) {
    return res
      .status(400)
      .json({ success: false, error: "Missing 'url' query parameter." });
  }

  try {
    const data = await downloadXhamster(url);
    const host = `${req.protocol}://${req.get("host")}`;
    const safeName = (data.title || "video").substring(0, 60).replace(/[^\w\s-]/g, "");

    if (Array.isArray(data.formats)) {
      data.formats = data.formats.map((f) => ({
        ...f,
        proxyDownload: f.url
          ? buildProxy(host, f.url, `${safeName}_${f.quality || f.format_id || "video"}.${f.ext || "mp4"}`)
          : null,
      }));
    }

    res.json({ success: true, creator: "DavidXTech", data });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

module.exports = { handleXhamsterSearch, handleXhamsterDownload };
