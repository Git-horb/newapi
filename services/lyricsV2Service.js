const axios = require("axios");

async function searchLyricsV2(title) {
  const keyword = String(title).trim();
  if (!keyword) throw new Error("Search query is required");

  try {
    const { data } = await axios.get(
      `https://lrclib.net/api/search?q=${encodeURIComponent(keyword)}`,
      {
        headers: {
          accept: "application/json, text/plain, */*",
          referer: `https://lrclib.net/search/${encodeURIComponent(keyword)}`,
          "user-agent":
            "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Mobile Safari/537.36",
        },
        timeout: 60000,
      }
    );

    if (!data) throw new Error("Response not found");
    if (!Array.isArray(data)) throw new Error("Invalid response format");

    const results = data.map((v) => ({
      id: v?.id ?? null,
      name: v?.name ?? null,
      track: v?.trackName ?? null,
      artist: v?.artistName ?? null,
      album: v?.albumName ?? null,
      duration: v?.duration ?? null,
      instrumental: v?.instrumental ?? false,
      songs: {
        lyrics: v?.plainLyrics ?? null,
      },
    }));

    return {
      query: keyword,
      total: results.length,
      results,
    };
  } catch (err) {
    throw new Error(
      err?.response?.data?.message ||
        err?.response?.data?.error ||
        err.message ||
        "Failed to search for lyrics"
    );
  }
}

module.exports = { searchLyricsV2 };
