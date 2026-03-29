const { searchYouTube, ytPlay, ytVideo } = require("../services/ytSearchService");

exports.search = async (req, res) => {
  try {
    const { q, limit } = req.query;
    if (!q) {
      return res.status(400).json({
        success: false,
        message: "Query parameter 'q' is required (search keyword)"
      });
    }

    const result = await searchYouTube(q, parseInt(limit) || 10);

    return res.status(200).json({
      success: true,
      creator: "DavidXTech",
      data: result
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.play = async (req, res) => {
  try {
    const { q, format, quality } = req.query;
    if (!q) {
      return res.status(400).json({
        success: false,
        message: "Query parameter 'q' is required (song/video name to play as audio)"
      });
    }

    const result = await ytPlay(q, format || 'mp3', quality || '128k');

    return res.status(200).json({
      success: true,
      creator: "DavidXTech",
      data: result
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

exports.video = async (req, res) => {
  try {
    const { q, quality } = req.query;
    if (!q) {
      return res.status(400).json({
        success: false,
        message: "Query parameter 'q' is required (video name to download)"
      });
    }

    const result = await ytVideo(q, quality || '720p');

    return res.status(200).json({
      success: true,
      creator: "DavidXTech",
      data: result
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};
