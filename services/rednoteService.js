const axios = require("axios");

const BASE_URL = "https://rednotedownloader.com";

async function resolveShortUrl(url) {
  try {
    const r = await axios.get(url, {
      maxRedirects: 10,
      timeout: 10000,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
      },
      validateStatus: () => true,
    });
    return r.request?.res?.responseUrl || r.config?.url || url;
  } catch {
    return url;
  }
}

async function fetchRednote(rawUrl) {
  if (!rawUrl) throw new Error("URL is required.");

  const url = rawUrl.includes("xhslink.com") ? await resolveShortUrl(rawUrl) : rawUrl;

  const response = await axios.post(
    `${BASE_URL}/id`,
    [url, ""],
    {
      headers: {
        Accept: "text/x-component",
        "Content-Type": "application/json",
        "Next-Action": "352bef296627adedcfc99e32c80dd93a4ee49d35",
        "Next-Router-State-Tree":
          '%5B%22%22%2C%7B%22children%22%3A%5B%5B%22locale%22%2C%22id%22%2C%22d%22%5D%2C%7B%22children%22%3A%5B%22__PAGE__%22%2C%7B%7D%2C%22%2Fid%22%2C%22refresh%22%5D%7D%2Cnull%2Cnull%2Ctrue%5D%7D%5D',
      },
      responseType: "text",
    }
  );

  const raw = response.data;

  if (typeof raw !== "string") {
    throw new Error("Unexpected response format");
  }

  const lines = raw.split("\n");
  let parsed = null;

  for (const line of lines) {
    const colonIndex = line.indexOf(":");
    if (colonIndex === -1) continue;
    const payload = line.substring(colonIndex + 1);
    try {
      const json = JSON.parse(payload);
      if (json && typeof json === "object" && json.title) {
        parsed = json;
        break;
      }
    } catch (e) {
    }
  }

  if (!parsed) {
    throw new Error("Could not parse media data from response");
  }

  const result = {
    author: parsed.author || null,
    title: parsed.title || null,
    thumbnail: parsed.thumbnail || null,
    duration: parsed.duration || null,
    type: parsed.type || null,
    medias: [],
  };

  if (Array.isArray(parsed.medias)) {
    result.medias = parsed.medias.map((m) => ({
      url: m.url && m.url.startsWith("/") ? `${BASE_URL}${m.url}` : m.url,
      quality: m.quality || null,
      extension: m.extension || null,
      type: m.type || null,
    }));
  }

  return result;
}

module.exports = { fetchRednote };
