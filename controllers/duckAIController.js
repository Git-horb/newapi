const { chat: duckChat } = require('../services/duckduckgoService');

const MAX_HISTORY = 20;
const SESSION_TTL = 30 * 60 * 1000;

const sessions = new Map();

function getSession(id) {
  if (!sessions.has(id)) {
    sessions.set(id, { messages: [], systemPrompt: null, lastUsed: Date.now() });
  }
  const s = sessions.get(id);
  s.lastUsed = Date.now();
  return s;
}

setInterval(() => {
  const cutoff = Date.now() - SESSION_TTL;
  for (const [id, s] of sessions.entries()) {
    if (s.lastUsed < cutoff) sessions.delete(id);
  }
}, 10 * 60 * 1000);

exports.chat = async (req, res) => {
  const { q, session, id, prompt, model } = req.query;
  if (!q) {
    return res.status(400).json({
      success: false,
      creator: 'DavidXTech',
      error: "Missing 'q' query parameter. Optional: 'id' (session ID), 'prompt' (system instruction), 'model'.",
    });
  }

  const sessionId = session || id || `anon_${Date.now()}`;
  const sess = getSession(sessionId);

  if (prompt && prompt.trim() && !sess.systemPrompt) {
    sess.systemPrompt = prompt.trim();
  }

  const history = sess.messages.slice(-MAX_HISTORY);

  const userContent = (history.length === 0 && sess.systemPrompt)
    ? `[Instructions: ${sess.systemPrompt}]\n\n${q}`
    : q;

  const messages = [...history, { role: 'user', content: userContent }];

  try {
    const reply = await duckChat(messages, model || 'gpt-4o-mini');

    sess.messages.push({ role: 'user', content: q });
    sess.messages.push({ role: 'assistant', content: reply });

    return res.json({
      success: true,
      creator: 'DavidXTech',
      data: {
        reply,
        session: sessionId,
        model: model || 'gpt-4o-mini',
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, creator: 'DavidXTech', error: err.message });
  }
};

exports.clearSession = async (req, res) => {
  const { session, id } = req.query;
  const sessionId = session || id;
  if (!sessionId) {
    return res.status(400).json({ success: false, creator: 'DavidXTech', error: "Missing 'session' or 'id' query parameter." });
  }
  const deleted = sessions.delete(sessionId);
  return res.json({
    success: true,
    creator: 'DavidXTech',
    message: deleted ? 'Session cleared.' : 'Session not found.',
  });
};
