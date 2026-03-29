const axios = require("axios");
const cheerio = require("cheerio");
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36";

function getRandomUserAgent() {
  const agents = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
  ];
  return agents[Math.floor(Math.random() * agents.length)];
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchWithAxios(url) {
  const response = await axios.get(url, {
    headers: {
      "User-Agent": UA,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
      Cookie: "age_gate=1",
    },
    timeout: 15000,
    maxRedirects: 5,
    responseType: "text",
  });
  return response.data;
}

async function searchXhamster(keyword) {
  if (!keyword) throw new Error("Keyword is required.");

  const url = `https://xhamster.com/search/${encodeURIComponent(keyword)}`;
  const data = await fetchWithAxios(url);

  const $ = cheerio.load(data);
  const results = [];

  $(".video-thumb").each((i, el) => {
    const $el = $(el);

    const title =
      $el.find(".video-thumb__name").text().trim() ||
      $el.find("img").attr("alt") ||
      null;

    const videoUrl = $el.find("a.video-thumb__image-container").attr("href");

    const thumb =
      $el.find("img").attr("data-src") || $el.find("img").attr("src");

    const duration =
      $el.find(".video-thumb__duration").text().trim() ||
      $el.find('[class*="duration"]').text().trim() ||
      null;

    let uploader =
      $el.find(".video-thumb__author").text().trim() ||
      $el.find(".video-thumb__channel-name").text().trim() ||
      $el.find('a[href*="/channels/"]').text().trim() ||
      $el.find('a[href*="/users/"]').text().trim() ||
      "";

    uploader = uploader.replace(/\s+/g, " ").split(" (")[0].trim();

    if (videoUrl && title) {
      results.push({
        title,
        url: videoUrl.startsWith("http")
          ? videoUrl
          : `https://xhamster.com${videoUrl}`,
        thumbnail: thumb || null,
        duration: duration || null,
        uploader: uploader || "Anonymous",
      });
    }
  });

  return results;
}

async function downloadXhamster(url) {
  if (!url) throw new Error("URL is required.");

  const apiUrl = "https://api.v02.savethevideo.com/tasks";
  const payload = { type: "info", url: url.trim() };

  const headers = {
    "Content-Type": "application/json",
    "User-Agent": getRandomUserAgent(),
    Referer: "https://www.savethevideo.com/",
    Origin: "https://www.savethevideo.com",
  };

  let data = null;
  let attempts = 0;
  const maxAttempts = 8;
  let waitTime = 6000;

  while (attempts < maxAttempts) {
    try {
      const res = await axios.post(apiUrl, payload, {
        headers,
        timeout: 30000,
      });
      data = res.data;

      if (data?.state === "completed") break;

      if (data?.state === "pending" || data?.state === "processing") {
        attempts++;
        await sleep(waitTime);
        waitTime = Math.min(waitTime * 1.45, 25000);
        continue;
      }

      throw new Error("Unexpected state: " + (data?.state || "unknown"));
    } catch (err) {
      if (err.response?.status === 429) {
        attempts++;
        await sleep(14000);
        waitTime = 14000;
        continue;
      }
      if (attempts === 0) attempts = 1;
      await sleep(5000);
      attempts++;
    }
  }

  if (!data || data.state !== "completed" || !data.result?.[0]) {
    throw new Error("Failed to fetch video data - timeout or no result");
  }

  const result = data.result[0];

  return {
    title: result.title || "Untitled",
    thumbnail: result.thumbnail || null,
    duration: result.duration || null,
    upload_date: result.upload_date || null,
    formats: (result.formats || [])
      .map((f) => ({
        format_id: f.format_id || null,
        quality: f.quality || f.format_note || null,
        url: f.url || null,
        ext: f.ext || null,
        filesize: f.filesize || null,
        width: f.width || null,
        height: f.height || null,
      }))
      .filter((f) => f.url),
  };
}

module.exports = { searchXhamster, downloadXhamster };
