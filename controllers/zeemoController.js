const { zeemoMp4, zeemoMp3 } = require('../services/zeemoService');

async function getMp4(req, res) {
  const { url, quality = '720' } = req.query;
  if (!url) return res.status(400).json({ error: 'url query param required' });
  try {
    const data = await zeemoMp4(url, String(quality).replace('p', ''));
    res.json({ success: true, ...data });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

async function getMp3(req, res) {
  const { url } = req.query;
  if (!url) return res.status(400).json({ error: 'url query param required' });
  try {
    const data = await zeemoMp3(url);
    res.json({ success: true, ...data });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

module.exports = { getMp4, getMp3 };
