const { downloadTiktokV2, searchTiktokV2 } = require("../services/tiktokV2Service");

function buildProxy(host, url, filename) {
  return `${host}/proxy?url=${encodeURIComponent(url)}&filename=${encodeURIComponent(filename)}`;
}

function proxyMedia(host, item) {
  const safeName = (item.author?.username || "tiktok") + "_" + (item.title || "media").substring(0, 40).replace(/[^\w\s-]/g, "");

  if (item.type === "slideshow" && Array.isArray(item.images)) {
    item.proxyImages = item.images.map((imgUrl, i) =>
      buildProxy(host, imgUrl, `${safeName}_${i + 1}.jpeg`)
    );
  } else {
    if (item.no_watermark) {
      item.proxyNoWatermark = buildProxy(host, item.no_watermark, `${safeName}.mp4`);
    }
  }

  if (item.music) {
    item.proxyMusic = buildProxy(host, item.music, `${safeName}_music.mp3`);
  }

  return item;
}

async function handleTiktokV2Download(req, res) {
  const { url } = req.query;
  if (!url) {
    return res
      .status(400)
      .json({ success: false, error: "Missing 'url' query parameter." });
  }

  try {
    const data = await downloadTiktokV2(url);
    const host = `${req.protocol}://${req.get("host")}`;
    proxyMedia(host, data);
    res.json({ success: true, creator: "DavidXTech", data });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

async function handleTiktokV2Search(req, res) {
  const { q, count, cursor } = req.query;
  if (!q) {
    return res
      .status(400)
      .json({ success: false, error: "Missing 'q' query parameter." });
  }

  try {
    const data = await searchTiktokV2(q, parseInt(count) || 10, parseInt(cursor) || 0);
    const host = `${req.protocol}://${req.get("host")}`;
    data.videos = data.videos.map((v) => proxyMedia(host, v));
    res.json({ success: true, creator: "DavidXTech", data });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

module.exports = { handleTiktokV2Download, handleTiktokV2Search };
