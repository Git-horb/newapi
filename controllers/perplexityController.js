const { ask } = require('../services/perplexityService');

const MAX_HISTORY = 10;
const SESSION_TTL = 30 * 60 * 1000;

const sessions = new Map();

function getSession(id) {
  if (!sessions.has(id)) {
    sessions.set(id, { history: [], systemPrompt: null, lastUsed: Date.now() });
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
  const { q, session, id, prompt } = req.query;

  if (!q) {
    return res.status(400).json({
      success: false,
      creator: 'DavidXTech',
      error: "Missing 'q' query parameter. Optional: 'session' (session ID), 'prompt' (system instruction).",
    });
  }

  const sessionId = session || id || `anon_${Date.now()}`;
  const sess = getSession(sessionId);

  if (prompt && prompt.trim() && !sess.systemPrompt) {
    sess.systemPrompt = prompt.trim();
  }

  let finalQuery = q;
  if (sess.history.length > 0 || sess.systemPrompt) {
    const parts = [];
    if (sess.systemPrompt) parts.push(`[Instructions: ${sess.systemPrompt}]`);
    if (sess.history.length > 0) {
      const recap = sess.history.slice(-MAX_HISTORY).map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n');
      parts.push(`[Previous conversation:\n${recap}]`);
    }
    parts.push(q);
    finalQuery = parts.join('\n\n');
  }

  try {
    const result = await ask(finalQuery, { mode: 'concise', search_focus: 'internet' });

    sess.history.push({ role: 'user', content: q });
    sess.history.push({ role: 'assistant', content: result.answer });

    return res.json({
      success: true,
      creator: 'DavidXTech',
      data: {
        reply: result.answer,
        sources: result.sources,
        session: sessionId,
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
