const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

const finalApiUrl = Buffer.from(
  "aHR0cHM6Ly9keHotYWkudmVyY2VsLmFwcC9hcGkvZ2VtaW5p",
  'base64'
).toString('utf8');

const sessions = new Map();
const SESSION_TTL = 30 * 60 * 1000;

setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (now - session.lastAccess > SESSION_TTL) {
      sessions.delete(id);
    }
  }
}, 60000);

function buildPromptWithHistory(history, newMessage) {
  if (!history || history.length === 0) {
    return newMessage;
  }
  const lines = history.map(turn =>
    `User: ${turn.user}\nGemini: ${turn.assistant}`
  ).join('\n');
  return `Continue this conversation naturally, remembering everything said:\n${lines}\nUser: ${newMessage}\nGemini:`;
}

async function gemini(query, sessionId) {
  let session = null;
  let isNew = false;

  if (sessionId) {
    if (sessions.has(sessionId)) {
      session = sessions.get(sessionId);
      session.lastAccess = Date.now();
    } else {
      session = { history: [], lastAccess: Date.now() };
      sessions.set(sessionId, session);
      isNew = true;
    }
  } else {
    sessionId = uuidv4();
    session = { history: [], lastAccess: Date.now() };
    sessions.set(sessionId, session);
    isNew = true;
  }

  const prompt = buildPromptWithHistory(session.history, query);

  const response = await axios.get(finalApiUrl, {
    params: { text: prompt },
    headers: {
      Accept: "application/json, text/plain, */*",
      "User-Agent": "Postify/1.0.0",
    },
    timeout: 30000,
    validateStatus: () => true,
  });

  const data = response.data;
  if (!data || !data.ok) {
    throw new Error(data?.message || `API returned status ${response.status}`);
  }

  const reply = (data.message || "").trim();

  session.history.push({ user: query, assistant: reply });
  if (session.history.length > 20) {
    session.history.shift();
  }

  return {
    message: reply,
    session: sessionId,
  };
}

module.exports = { gemini };
