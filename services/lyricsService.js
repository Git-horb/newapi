const axios = require("axios");

async function fetchLyrics(artist, song) {
  const r = await axios.get("https://lrclib.net/api/get", {
    params: { artist_name: artist, track_name: song },
    headers: { "User-Agent": "Mozilla/5.0" },
    timeout: 12000,
    validateStatus: () => true,
  });

  if (r.status === 404 || !r.data?.plainLyrics) {
    const search = await axios.get("https://lrclib.net/api/search", {
      params: { q: `${artist} ${song}` },
      headers: { "User-Agent": "Mozilla/5.0" },
      timeout: 12000,
      validateStatus: () => true,
    });
    const first = (search.data || []).find(item => item?.plainLyrics);
    if (!first) throw new Error("Lyrics not found");
    return first.plainLyrics;
  }

  return r.data.plainLyrics;
}

module.exports = { fetchLyrics };
