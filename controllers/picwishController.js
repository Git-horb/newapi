const { removeBackground, enhanceImage } = require("../services/picwishService");

function buildProxy(host, url, filename) {
  return `${host}/proxy?url=${encodeURIComponent(url)}&filename=${encodeURIComponent(filename)}`;
}

async function handleRemoveBackground(req, res) {
  const { url } = req.query;
  if (!url) {
    return res.status(400).json({ success: false, error: "Missing 'url' query parameter (image URL)." });
  }

  try {
    const data = await removeBackground(url);
    const host = `${req.protocol}://${req.get("host")}`;

    if (data.image) {
      data.proxyDownload = buildProxy(host, data.image, "background_removed.png");
    }

    res.json({ success: true, creator: "DavidXTech", data });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

async function handleEnhanceImage(req, res) {
  const { url, face } = req.query;
  if (!url) {
    return res.status(400).json({ success: false, error: "Missing 'url' query parameter (image URL)." });
  }

  const enhanceFace = face !== "false" && face !== "0";

  try {
    const data = await enhanceImage(url, enhanceFace);
    const host = `${req.protocol}://${req.get("host")}`;

    if (data.image) {
      data.proxyDownload = buildProxy(host, data.image, "enhanced.png");
    }

    res.json({ success: true, creator: "DavidXTech", data });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

module.exports = { handleRemoveBackground, handleEnhanceImage };
