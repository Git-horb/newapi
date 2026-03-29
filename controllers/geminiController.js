const { gemini } = require("../services/geminiService");

exports.chat = async (req, res) => {
  try {
    const { q, session } = req.query;
    if (!q) {
      return res.status(400).json({
        success: false,
        message: "Query parameter 'q' is required. Optional: 'session' (session ID from previous response for memory)"
      });
    }

    const result = await gemini(q, session || null);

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
