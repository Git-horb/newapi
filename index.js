const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const { connect: connectDB } = require("./lib/db");
const apiKeyAuth = require("./middleware/apiKeyAuth");

const app = express();

app.use(cors());
app.use(express.json());
app.set("json spaces", 2);
app.use(morgan("dev"));
app.use(express.static("public"));

app.get("/config.js", (req, res) => {
  res.type("application/javascript");
  res.send(`window.PLAYGROUND_API_KEY = "${process.env.PLAYGROUND_API_KEY || ''}";`);
});

app.use("/api", apiKeyAuth);

const axios = require("axios");

// Proxy endpoint to handle media downloads
app.get("/proxy", async (req, res) => {
  let { url, filename } = req.query;
  if (!url) return res.status(400).send("URL is required");

  const isMp3 = filename && filename.endsWith(".mp3");

  try {
    url = decodeURIComponent(url);
    if (url.includes('%') && !url.includes('://')) {
      url = decodeURIComponent(url);
    }

    const axiosConfig = {
      responseType: "stream",
      timeout: 30000,
      validateStatus: () => true
    };

    const attemptFetch = async (userAgent) => {
      const headers = {
        "User-Agent": userAgent,
        "Accept": "*/*",
        "Accept-Language": "en-US,en;q=0.9",
        "Connection": "keep-alive"
      };

      if (url.includes('cnvmp3.online')) {
        headers["Origin"] = "https://cnvmp3.com";
        headers["Referer"] = "https://cnvmp3.com/v51";
      }

      if (url.includes('googlevideo.com')) {
        headers["Referer"] = "https://www.youtube.com/";
        const range = req.headers['range'];
        if (range) headers["Range"] = range;
      }

      // fastcarrycdn blocks browser UAs — use a plain non-browser agent
      if (url.includes('fastcarrycdn.online')) {
        headers["User-Agent"] = "python-requests/2.31.0";
        delete headers["Accept-Language"];
      }

      return axios({
        ...axiosConfig,
        method: "get",
        url: url,
        headers: headers,
        maxRedirects: 10,
        decompress: true
      });
    };

    let response = await attemptFetch("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36");

    if (response.status === 403) {
      console.log("Proxy 403, attempting secondary fetch with mobile UA...");
      response = await attemptFetch("Mozilla/5.0 (iPhone; CPU iPhone OS 17_4_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4.1 Mobile/15E148 Safari/604.1");
    }

    if (response.status !== 200 && response.status !== 206) {
      console.error(`Proxy failed with status ${response.status}`);
      return res.status(response.status).send(`Error: Source returned ${response.status}`);
    }

    const responseHeaders = {
      'Content-Type': isMp3 ? 'audio/mpeg' : (response.headers['content-type'] || 'application/octet-stream'),
      'Content-Disposition': `attachment; filename="${filename || 'download'}"`,
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    };

    if (response.headers['content-length'] && !isMp3) {
      responseHeaders['Content-Length'] = response.headers['content-length'];
    }
    if (response.headers['content-range']) {
      responseHeaders['Content-Range'] = response.headers['content-range'];
    }
    if (response.headers['accept-ranges']) {
      responseHeaders['Accept-Ranges'] = response.headers['accept-ranges'];
    }

    res.status(response.status).set(responseHeaders);

    response.data.pipe(res);
  } catch (error) {
    console.error("Proxy error:", error.message);
    res.status(500).send(`Error: ${error.message}`);
  }
});

app.use("/api/bluesky", require("./routes/bluesky"));
app.use("/api/capcut", require("./routes/capcut"));
app.use("/api/dailymotion", require("./routes/dailymotion"));
app.use("/api/douyin", require("./routes/douyin"));
app.use("/api/kuaishou", require("./routes/kuaishou"));
app.use("/api/linkedin", require("./routes/linkedin"));
app.use("/api/facebook", require("./routes/facebook"));
app.use("/api/facebookv2", require("./routes/facebookV2"));
app.use("/api/instagram", require("./routes/instagram"));
app.use("/api/instagramv2", require("./routes/instagramV2"));
app.use("/api/search", require("./routes/lyrics"));
app.use("/api/searchv2", require("./routes/lyricsV2"));
app.use("/api/pinterest", require("./routes/pinterest"));
app.use("/api/reddit", require("./routes/reddit"));
app.use("/api/spotify", require("./routes/spotify"));
app.use("/api/snapchat", require("./routes/snapchat"));
app.use("/api/soundcloud", require("./routes/soundcloud"));
app.use("/api/terabox", require("./routes/terabox"));
app.use("/api/threads", require("./routes/threads"));
app.use("/api/tiktok", require("./routes/tiktok"));
app.use("/api/tumblr", require("./routes/tumblr"));
app.use("/api/twitter", require("./routes/twitter"));
app.use("/api/youtube", require("./routes/youtube"));
app.use("/api/youtubev2", require("./routes/youtubeV2"));
app.use("/api/newyt", require("./routes/ssyoutube"));
app.use("/api/ytfast", require("./routes/ytfast"));
app.use("/api/ytmp3", require("./routes/ytmp3"));
app.use("/api/ytmp3v2", require("./routes/ytmp3V2"));
app.use("/api/savetube", require("./routes/savetube"));
app.use("/api/google", require("./routes/googleImage"));
app.use("/api/ai", require("./routes/metaAI"));
app.use("/api/pixnova", require("./routes/pixnova"));
app.use("/api/gemini", require("./routes/gemini"));
app.use("/api/shazam", require("./routes/shazam"));
app.use("/api/yt", require("./routes/ytSearch"));
app.use("/api/upscale", require("./routes/upscale"));
app.use("/api/spotifyv2", require("./routes/spotifyV2"));
app.use("/api/rednote", require("./routes/rednote"));
app.use("/api/tiktokv2", require("./routes/tiktokV2"));
app.use("/api/xhamster", require("./routes/xhamster"));
app.use("/api/pornhub", require("./routes/pornhub"));
app.use("/api/picwish", require("./routes/picwish"));
app.use("/api/aiimage", require("./routes/aiImage"));
app.use("/api/zeemo", require("./routes/zeemo"));
app.use("/api/vimeo", require("./routes/vimeo"));

app.use("/admin", require("./routes/admin"));

const endpoints = [
  "/api/bluesky",
  "/api/capcut",
  "/api/dailymotion",
  "/api/douyin",
  "/api/kuaishou",
  "/api/linkedin",
  "/api/facebook",
  "/api/instagram",
  "/api/instagramv2",
  "/api/search/lyrics",
  "/api/searchv2/lyrics",
  "/api/pinterest",
  "/api/reddit",
  "/api/snapchat",
  "/api/spotify",
  "/api/soundcloud",
  "/api/terabox",
  "/api/threads",
  "/api/tiktok",
  "/api/tumblr",
  "/api/twitter",
  "/api/youtube",
  "/api/youtubev2",
  "/api/ytmp3",
  "/api/ytmp3v2",
  "/api/savetube",
  "/api/google",
  "/api/ai",
  "/api/pixnova",
  "/api/gemini",
  "/api/shazam",
  "/api/yt",
  "/api/upscale",
  "/api/spotifyv2",
  "/api/rednote",
  "/api/tiktokv2",
  "/api/xhamster",
  "/api/pornhub",
  "/api/picwish",
  "/api/aiimage",
  "/api/vimeo",
];

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    creator: "DavidXTech",
    author: "David X Tech",
    contact: "https://davidxtech.de/",
    message: "DavidXTech Downloader API v1 is running",
    endpoints,
  });
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    creator: "DavidXTech",
    error: "Endpoint not found",
  });
});

app.use((err, req, res, next) => {
  console.error("❌ Error:", err.message);
  res.status(500).json({
    success: false,
    creator: "DavidXTech",
    error: "Internal Server Error",
  });
});

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch(err => {
    console.error('[Startup] MongoDB connection failed:', err.message);
    process.exit(1);
  });

module.exports = app;
