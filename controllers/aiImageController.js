const { editImage } = require("../services/aiImageService");

function buildProxy(host, url, filename) {
  return `${host}/proxy?url=${encodeURIComponent(url)}&filename=${encodeURIComponent(filename)}`;
}

async function handleEdit(req, res) {
  const { url, prompt } = req.query;
  if (!url) {
    return res.status(400).json({ success: false, error: "Missing 'url' query parameter (image URL)." });
  }
  if (!prompt) {
    return res.status(400).json({ success: false, error: "Missing 'prompt' query parameter (edit instruction)." });
  }

  try {
    const data = await editImage(url, prompt);
    const host = `${req.protocol}://${req.get("host")}`;
    if (data.image) {
      data.proxyDownload = buildProxy(host, data.image, "ai_edited.jpg");
    }
    res.json({ success: true, creator: "DavidXTech", data });
  } catch (err) {
    const errorMsg = err && typeof err.message === "string" ? err.message : (typeof err === "string" ? err : JSON.stringify(err));
    res.status(500).json({ creator: "DavidXTech", success: false, error: errorMsg });
  }
}

module.exports = { handleEdit };
