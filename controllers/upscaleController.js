const { upscale } = require('../services/upscaleService');

exports.upscaleImage = async (req, res) => {
  try {
    const { url, scale = '2' } = req.query;

    if (!url) {
      return res.status(400).json({
        success: false,
        creator: 'DavidXTech',
        error: 'URL parameter is required'
      });
    }

    if (!['2', '4'].includes(String(scale))) {
      return res.status(400).json({
        success: false,
        creator: 'DavidXTech',
        error: 'Scale must be 2 or 4'
      });
    }

    const resultBuffer = await upscale(url, String(scale));

    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Disposition', `attachment; filename="upscaled_${scale}x_${Date.now()}.png"`);
    res.setHeader('Content-Length', resultBuffer.length);
    res.send(resultBuffer);

  } catch (error) {
    console.error('Upscale error:', error.message);
    res.status(500).json({
      success: false,
      creator: 'DavidXTech',
      error: error.message || 'Failed to upscale image'
    });
  }
};
