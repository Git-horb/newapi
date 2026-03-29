const { chat, clearSession } = require("../services/chatbotService");

exports.chat = async (req, res) => {
  const { q, session, id, prompt } = req.query;
  if (!q) {
    return res.status(400).json({
      success: false,
      creator: "DavidXTech",
      error: "Missing 'q' query parameter. Optional: 'session' or 'id' (session ID for memory), 'prompt' (system prompt).",
    });
  }

  const sessionId = session || id || `anon_${Date.now()}`;

  try {
    const result = await chat(q, sessionId, prompt || null);
    return res.json({
      success: true,
      creator: "DavidXTech",
      data: {
        reply: result.reply,
        session: sessionId,
        source: result.source,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, creator: "DavidXTech", error: err.message });
  }
};

exports.clearSession = async (req, res) => {
  const { session, id } = req.query;
  const sessionId = session || id;
  if (!sessionId) {
    return res.status(400).json({ success: false, creator: "DavidXTech", error: "Missing 'session' or 'id' query parameter." });
  }
  const cleared = clearSession(sessionId);
  return res.json({
    success: true,
    creator: "DavidXTech",
    message: cleared ? "Session cleared." : "Session not found.",
  });
};
