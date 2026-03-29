const { ssyoutube } = require('../services/ssyoutubeService');

async function handleNewMp4(req, res) {
  const { url, quality } = req.query;
  if (!url) {
    return res.status(400).json({ creator: 'DavidXTech', success: false, error: "Missing 'url' query parameter." });
  }

  const resolution = (quality || '720').replace('p', '');

  try {
    const data = await ssyoutube(url, resolution);
    res.json({ creator: 'DavidXTech', success: true, data });
  } catch (err) {
    res.status(500).json({ creator: 'DavidXTech', success: false, error: err.message });
  }
}

async function handleNewMp3(req, res) {
  const { url } = req.query;
  if (!url) {
    return res.status(400).json({ creator: 'DavidXTech', success: false, error: "Missing 'url' query parameter." });
  }

  try {
    const data = await ssyoutube(url, 'audio');

    // fastcarrycdn.online blocks browser user-agents, so route through our proxy
    if (data.downloadUrl && data.downloadUrl.includes('fastcarrycdn.online')) {
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const filename = `${data.title || 'audio'}.mp3`.replace(/[^\w\s.-]/g, '');
      data.downloadUrl = `${baseUrl}/proxy?url=${encodeURIComponent(data.downloadUrl)}&filename=${encodeURIComponent(filename)}`;
    }

    res.json({ creator: 'DavidXTech', success: true, data });
  } catch (err) {
    res.status(500).json({ creator: 'DavidXTech', success: false, error: err.message });
  }
}

module.exports = { handleNewMp4, handleNewMp3 };
