const { fetchRednote } = require("../services/rednoteService");

async function handleRednoteDownload(req, res) {
  const { url } = req.query;
  if (!url) {
    return res
      .status(400)
      .json({ success: false, error: "Missing 'url' query parameter." });
  }

  try {
    const data = await fetchRednote(url);
    const host = `${req.protocol}://${req.get("host")}`;

    if (Array.isArray(data.medias)) {
      data.medias = data.medias.map((m) => {
        const ext = m.extension || "mp4";
        const filename = `${(data.author || "rednote")}_${(data.title || "download").substring(0, 30)}.${ext}`;
        return {
          ...m,
          proxyDownload: `${host}/proxy?url=${encodeURIComponent(m.url)}&filename=${encodeURIComponent(filename)}`,
        };
      });
    }

    res.json({ success: true, creator: "DavidXTech", data });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

module.exports = { handleRednoteDownload };
