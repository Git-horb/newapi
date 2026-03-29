const { saveTubeMp3, saveTubeMp4 } = require('../services/saveTubeService');

async function handleSaveTubeMp3(req, res) {
  const { url } = req.query;
  if (!url) {
    return res.status(400).json({ success: false, error: "Missing 'url' query parameter." });
  }
  try {
    const data = await saveTubeMp3(url);
    res.json({ success: true, creator: 'DavidXTech', data });
  } catch (err) {
    res.status(500).json({ success: false, creator: 'DavidXTech', error: err.message });
  }
}

async function handleSaveTubeMp4(req, res) {
  const { url } = req.query;
  if (!url) {
    return res.status(400).json({ success: false, error: "Missing 'url' query parameter." });
  }
  try {
    const data = await saveTubeMp4(url);
    res.json({ success: true, creator: 'DavidXTech', data });
  } catch (err) {
    res.status(500).json({ success: false, creator: 'DavidXTech', error: err.message });
  }
}

module.exports = { handleSaveTubeMp3, handleSaveTubeMp4 };
