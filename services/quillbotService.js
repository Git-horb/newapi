const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

const FIREBASE_API_KEY = 'AIzaSyAhX7hgWsGjY-Lo6eqwJmuRU2xxNRTY7kQ';
const QB_API = 'https://quillbot.com/api/ai-chat/chat/conversation';
const FIREBASE_SIGNUP = `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FIREBASE_API_KEY}`;

let cachedToken = null;
let tokenExpiry = 0;

async function getToken() {
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken;
  const r = await axios.post(
    FIREBASE_SIGNUP,
    { returnSecureToken: true },
    {
      headers: {
        'Content-Type': 'application/json',
        'Referer': 'https://quillbot.com/',
        'Origin': 'https://quillbot.com',
      },
      timeout: 8000,
    }
  );
  cachedToken = r.data.idToken;
  tokenExpiry = Date.now() + 55 * 60 * 1000;
  return cachedToken;
}

const sessions = new Map();

function getConvId(sessionId) {
  if (!sessions.has(sessionId)) {
    sessions.set(sessionId, { convId: uuidv4(), lastUsed: Date.now() });
  }
  const s = sessions.get(sessionId);
  s.lastUsed = Date.now();
  return s.convId;
}

setInterval(() => {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  for (const [id, s] of sessions.entries()) {
    if (s.lastUsed < cutoff) sessions.delete(id);
  }
}, 30 * 60 * 1000);

async function chat(message, sessionId) {
  const token = await getToken();
  const convId = getConvId(sessionId);

  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:147.0) Gecko/20100101 Firefox/147.0',
    'useridtoken': token,
    'webapp-version': '40.142.0',
    'platform-type': 'webapp',
    'qb-product': 'ai-chat',
    'Referer': 'https://quillbot.com/ai-chat',
    'Origin': 'https://quillbot.com',
    'Content-Type': 'application/json',
    'Accept': 'text/event-stream',
  };

  const body = {
    message: { content: message + '\n\n' },
    context: { editorContext: '', selectionContext: '', userDialect: 'en-ca' },
    origin: { name: 'mobile-apps.chat', url: 'https://quillbot.com' },
  };

  const response = await axios.post(`${QB_API}/${convId}`, body, {
    headers,
    timeout: 30000,
    responseType: 'stream',
    validateStatus: () => true,
  });

  if (response.status !== 200) {
    let errData = '';
    response.data.on('data', c => errData += c);
    await new Promise(res => response.data.on('end', res));
    throw new Error(`QuillBot error ${response.status}: ${errData.slice(0, 200)}`);
  }

  let rawData = '';
  response.data.on('data', chunk => { rawData += chunk; });
  await new Promise(res => response.data.on('end', res));

  const lines = rawData.split('\n').filter(Boolean);
  let reply = '';
  for (const line of lines) {
    try {
      const obj = JSON.parse(line);
      if (obj.type === 'content' && obj.content) {
        reply += obj.content;
      }
    } catch {}
  }

  if (!reply.trim()) throw new Error('QuillBot returned empty response.');
  return { reply: reply.trim(), sessionId, convId };
}

function clearSession(sessionId) {
  return sessions.delete(sessionId);
}

module.exports = { chat, clearSession };
