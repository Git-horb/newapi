const { fetchLyrics } = require("../services/lyricsService");

async function handleLyricsSearch(req, res) {
  const { artist, song } = req.query;
  if (!artist || !song) {
    return res.status(400).json({ 
      creator: "DavidXTech", 
      success: false, 
      error: "Missing 'artist' or 'song' query parameters." 
    });
  }

  try {
    const lyrics = await fetchLyrics(artist, song);
    res.json({ 
      success: true, 
      creator: "DavidXTech", 
      data: { artist, song, lyrics } 
    });
  } catch (err) {
    res.status(500).json({ 
      creator: "DavidXTech", 
      success: false, 
      error: err.message 
    });
  }
}

module.exports = { handleLyricsSearch };
