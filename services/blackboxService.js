const axios = require('axios');

const sessions = new Map();
const SESSION_TTL = 30 * 60 * 1000;

const CHAT_URL = 'https://text.pollinations.ai/openai';

function getSession(id) {
  const session = sessions.get(id);
  if (session) {
    session.lastAccess = Date.now();
    return session;
  }
  return null;
}

function createSession(id) {
  const session = {
    messages: [],
    lastAccess: Date.now()
  };
  sessions.set(id, session);
  return session;
}

setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (now - session.lastAccess > SESSION_TTL) {
      sessions.delete(id);
    }
  }
}, 60000);

async function chat(message, userId, systemPrompt) {
  let session;

  if (userId) {
    session = getSession(userId);
    if (!session) {
      session = createSession(userId);
    }
  } else {
    session = { messages: [] };
  }

  if (systemPrompt && session.messages.length === 0) {
    session.messages.push({ role: 'system', content: systemPrompt });
  }

  session.messages.push({ role: 'user', content: message });

  const response = await axios.post(CHAT_URL, {
    model: 'openai',
    messages: session.messages
  }, {
    headers: { 'Content-Type': 'application/json' },
    timeout: 30000
  });

  const data = response.data;
  const reply = data.choices?.[0]?.message?.content || '';

  session.messages.push({ role: 'assistant', content: reply });

  if (session.messages.length > 30) {
    const systemMsgs = session.messages.filter(m => m.role === 'system');
    const rest = session.messages.filter(m => m.role !== 'system').slice(-20);
    session.messages = [...systemMsgs, ...rest];
  }

  return {
    response: reply,
    model: 'openai (GPT-OSS 20B)',
    sessionId: userId || null,
    messageCount: session.messages.length
  };
}

function clearSession(userId) {
  return sessions.delete(userId);
}

module.exports = { chat, clearSession };
