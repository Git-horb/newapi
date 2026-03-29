const axios = require('axios');
const { chat: quillbotChat, clearSession: quillbotClearSession } = require('./quillbotService');

const DDG_SEARCH_URL = 'https://html.duckduckgo.com/html/';

async function searchWeb(query) {
  try {
    const r = await axios.get(DDG_SEARCH_URL, {
      params: { q: query },
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:147.0) Gecko/20100101 Firefox/147.0',
        'Accept': 'text/html',
      },
      timeout: 8000,
    });
    const html = String(r.data);
    const titles = [...html.matchAll(/<a[^>]+class="result__a"[^>]*>(.*?)<\/a>/gs)]
      .map(m => m[1].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&gt;/g, '>').replace(/&lt;/g, '<').trim())
      .filter(Boolean);
    const snippets = [...html.matchAll(/<a[^>]+class="result__snippet"[^>]*>(.*?)<\/a>/gs)]
      .map(m => m[1].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').trim())
      .filter(Boolean);
    const results = titles.slice(0, 5)
      .map((t, i) => ({ title: t, snippet: snippets[i] || '' }))
      .filter(r => r.snippet);
    return results;
  } catch {
    return [];
  }
}

function clearSession(sessionId) {
  return quillbotClearSession(sessionId);
}

async function chat(message, sessionId) {
  const searchResults = await searchWeb(message);
  const searchContext = searchResults.length > 0
    ? 'Current web search results:\n' + searchResults.map((r, i) => `[${i + 1}] ${r.title}: ${r.snippet}`).join('\n') + '\n\nUser question: '
    : '';

  const fullMessage = searchContext + message;

  const result = await quillbotChat(fullMessage, sessionId);

  return {
    reply: result.reply,
    sessionId,
    source: searchResults.length > 0 ? 'web_search+ai' : 'ai',
  };
}

module.exports = { chat, clearSession };
