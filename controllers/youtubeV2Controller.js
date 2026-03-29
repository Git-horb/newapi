const { dxzDownload } = require("../services/youtubeV2Service");

async function handleYouTubeV2MP4(req, res) {
  const { url, quality } = req.query;
  if (!url) {
    return res.status(400).json({ success: false, error: "Missing 'url' query parameter." });
  }

  try {
    const data = await dxzDownload(url, quality || '720', 'mp4');
    const host = `${req.protocol}://${req.get('host')}`;
    const filename = `${data.title}.mp4`.replace(/ /g, '%20');
    data.proxyDownload = `${host}/proxy?url=${encodeURIComponent(data.download)}&filename=${filename}`;
    res.json({ success: true, creator: "DavidXTech", data });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

async function handleYouTubeV2MP3(req, res) {
  const { url, quality } = req.query;
  if (!url) {
    return res.status(400).json({ success: false, error: "Missing 'url' query parameter." });
  }

  try {
    const data = await dxzDownload(url, quality || '320', 'mp3');
    const host = `${req.protocol}://${req.get('host')}`;
    const filename = `${data.title}.mp3`.replace(/ /g, '%20');
    data.proxyDownload = `${host}/proxy?url=${encodeURIComponent(data.download)}&filename=${filename}`;
    res.json({ success: true, creator: "DavidXTech", data });
  } catch (err) {
    res.status(500).json({ creator: "DavidXTech", success: false, error: err.message });
  }
}

module.exports = { handleYouTubeV2MP4, handleYouTubeV2MP3 };
