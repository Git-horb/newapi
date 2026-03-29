const express = require("express");
const router = express.Router();
const axios = require("axios");

const HF_BASE = "https://trackingsvg-ph-apiii.hf.space";

async function proxyJson(endpoint, params, res) {
  try {
    const response = await axios.get(`${HF_BASE}${endpoint}`, {
      params,
      timeout: 40000,
    });
    res.json(response.data);
  } catch (err) {
    const status = err.response?.status || 500;
    const data = err.response?.data || { success: false, error: err.message };
    res.status(status).json(data);
  }
}

router.get("/search", (req, res) => {
  proxyJson("/search", { q: req.query.q, page: req.query.page || 1 }, res);
});

router.get("/download", async (req, res) => {
  try {
    const response = await axios.get(`${HF_BASE}/download`, {
      params: { url: req.query.url },
      timeout: 40000,
    });

    const body = response.data;
    const host = `${req.protocol}://${req.get("host")}`;

    if (body?.data?.formats) {
      body.data.formats = body.data.formats
        .filter((f) => f.quality && /\d/.test(f.quality))
        .map((f) => ({
          ...f,
          convert: f.url
            ? `${host}/api/pornhub/mp4?m3u8=${encodeURIComponent(f.url)}&filename=${encodeURIComponent((body.data.viewkey || "video") + "_" + f.quality + ".mp4")}`
            : undefined,
        }));
    }

    res.json(body);
  } catch (err) {
    const status = err.response?.status || 500;
    const data = err.response?.data || { success: false, error: err.message };
    res.status(status).json(data);
  }
});

router.get("/mp4", async (req, res) => {
  const { m3u8, filename } = req.query;
  if (!m3u8) {
    return res.status(400).json({ success: false, error: "Missing 'm3u8' query parameter." });
  }
  try {
    const upstream = await axios.get(`${HF_BASE}/mp4`, {
      params: { m3u8, filename: filename || "video.mp4" },
      responseType: "stream",
      timeout: 60000,
    });
    res.setHeader("Content-Type", upstream.headers["content-type"] || "video/mp4");
    res.setHeader(
      "Content-Disposition",
      upstream.headers["content-disposition"] || `attachment; filename="${filename || "video.mp4"}"`
    );
    res.setHeader("Transfer-Encoding", "chunked");
    upstream.data.pipe(res);
    upstream.data.on("error", () => { if (!res.writableEnded) res.end(); });
    req.on("close", () => upstream.data.destroy());
  } catch (err) {
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: err.message });
    } else if (!res.writableEnded) {
      res.end();
    }
  }
});

module.exports = router;
