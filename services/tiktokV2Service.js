const axios = require("axios");

const HEADERS = {
  "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
  Cookie: "current_language=en",
  "User-Agent":
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36",
};

function formatResult(data) {
  const isSlideshow = Array.isArray(data.images) && data.images.length > 0;

  const result = {
    type: isSlideshow ? "slideshow" : "video",
    title: data.title || null,
    author: {
      username: data.author?.unique_id || data.author?.nickname,
      nickname: data.author?.nickname,
      avatar: data.author?.avatar,
    },
    cover: data.cover,
    origin_cover: data.origin_cover,
    duration: data.duration || null,
    music: data.music,
    music_info: data.music_info || null,
    stats: {
      plays: data.play_count,
      likes: data.digg_count,
      comments: data.comment_count,
      shares: data.share_count,
      favorites: data.collect_count,
    },
    region: data.region,
    create_time: data.create_time ? new Date(data.create_time * 1000) : null,
  };

  if (isSlideshow) {
    result.images = data.images.filter((img) => typeof img === "string");
  } else {
    result.no_watermark = data.play;
    result.watermark = data.wmplay || null;
    result.hd = data.hdplay || null;
  }

  return result;
}

async function downloadTiktokV2(url, options = {}) {
  const { maxRetries = 2, timeout = 15000 } = options;

  let attempts = 0;
  while (attempts <= maxRetries) {
    try {
      const encodedParams = new URLSearchParams();
      encodedParams.set("url", url);
      encodedParams.set("hd", "1");

      const response = await axios({
        method: "POST",
        url: "https://tikwm.com/api/",
        timeout,
        headers: HEADERS,
        data: encodedParams.toString(),
      });

      if (!response.data || response.data.code !== 0) {
        throw new Error(response.data?.msg || "API returned non-zero code");
      }

      return formatResult(response.data.data);
    } catch (error) {
      attempts++;
      if (attempts > maxRetries) throw error;
      await new Promise((r) => setTimeout(r, 1500 * attempts));
    }
  }
}

async function searchTiktokV2(keywords, count = 10, cursor = 0) {
  if (!keywords) throw new Error("Keywords are required.");

  const response = await axios({
    method: "GET",
    url: "https://tikwm.com/api/feed/search",
    params: { keywords, count, cursor },
    headers: HEADERS,
    timeout: 15000,
  });

  if (!response.data || response.data.code !== 0) {
    throw new Error(response.data?.msg || "Search API returned non-zero code");
  }

  const videos = response.data.data?.videos || [];

  return {
    cursor: response.data.data?.cursor || 0,
    hasMore: response.data.data?.hasMore || false,
    videos: videos.map((v) => formatResult(v)),
  };
}

module.exports = { downloadTiktokV2, searchTiktokV2 };
