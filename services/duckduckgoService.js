const axios = require('axios');
const { JSDOM } = require('jsdom');
const crypto = require('crypto');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36';
const STATUS_URL = 'https://duckduckgo.com/duckchat/v1/status';
const CHAT_URL = 'https://duckduckgo.com/duckchat/v1/chat';

const STATUS_HEADERS = {
  'accept': 'text/event-stream',
  'accept-language': 'en-US,en;q=0.9',
  'cache-control': 'no-store',
  'User-Agent': UA,
  'origin': 'https://duckduckgo.com',
  'referer': 'https://duckduckgo.com/',
  'sec-ch-ua': '"Not A(Brand";v="8", "Chromium";v="133", "Google Chrome";v="133"',
  'sec-ch-ua-mobile': '?0',
  'sec-ch-ua-platform': '"Windows"',
  'sec-fetch-dest': 'empty',
  'sec-fetch-mode': 'cors',
  'sec-fetch-site': 'same-origin',
  'x-vqd-accept': '1',
  'Cookie': 'dcm=3',
};

function sha256b64(str) {
  return crypto.createHash('sha256').update(String(str)).digest('base64');
}

/* Visit the DDG homepage first to get a real session cookie, then hit status */
async function getTokens() {
  // Step 1: fetch the main page to establish a session
  const home = await axios.get('https://duckduckgo.com/', {
    headers: { 'User-Agent': UA, 'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', 'Accept-Language': 'en-US,en;q=0.9' },
    timeout: 12000,
    validateStatus: () => true,
    maxRedirects: 5,
  });

  // Collect any cookies from the home page
  const homeCookies = (home.headers['set-cookie'] || [])
    .map(c => c.split(';')[0])
    .join('; ');
  const cookieStr = homeCookies ? `dcm=3; ${homeCookies}` : 'dcm=3';

  // Step 2: hit the status endpoint with those cookies
  const r = await axios.get(STATUS_URL, {
    headers: { ...STATUS_HEADERS, Cookie: cookieStr },
    timeout: 12000,
    validateStatus: () => true,
  });

  return {
    vqd4: r.headers['x-vqd-4'] || null,
    hashChallenge: r.headers['x-vqd-hash-1'] || null,
    cookie: cookieStr,
  };
}

async function solveChallenge(encodedChallenge) {
  const js = Buffer.from(encodedChallenge, 'base64').toString('utf8');

  const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', {
    url: 'https://duckduckgo.com/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
  });
  const { window } = dom;

  Object.defineProperty(window.navigator, 'userAgent', { get: () => UA, configurable: true });
  Object.defineProperty(window.navigator, 'webdriver', { get: () => false, configurable: true });

  const setupScript = window.document.createElement('script');
  setupScript.textContent = `
    (function() {
      var _origCreate = document.createElement.bind(document);
      document.createElement = function(tag) {
        if (tag === 'iframe') {
          var fakeIframe = _origCreate('div');
          var fakeWindow = { get: undefined, Proxy: window.Proxy };
          Object.defineProperty(fakeIframe, 'contentWindow', { get: function(){ return fakeWindow; }, configurable: true });
          Object.defineProperty(fakeIframe, 'contentDocument', { get: function(){ return null; }, configurable: true });
          Object.defineProperty(fakeIframe, 'srcdoc', { get: function(){ return ''; }, set: function(v){}, configurable: true });
          return fakeIframe;
        }
        return _origCreate(tag);
      };
      var _origAppend = document.body.appendChild.bind(document.body);
      document.body.appendChild = function(el) {
        if (el && el.tagName && el.tagName.toLowerCase() === 'iframe') return el;
        return _origAppend(el);
      };
      var _origRemove = document.body.removeChild.bind(document.body);
      document.body.removeChild = function(el) {
        try { return _origRemove(el); } catch(e) { return el; }
      };
    })();
  `;
  window.document.head.appendChild(setupScript);

  return new Promise((resolve, reject) => {
    const to = setTimeout(() => {
      try { dom.window.close(); } catch (e) {}
      reject(new Error('challenge timeout'));
    }, 8000);

    const s = window.document.createElement('script');
    s.textContent = `
      (async function() {
        try {
          var r = await (${js});
          window.__r = r;
        } catch(e) {
          window.__e = e.message;
        }
        window.__d = true;
      })();
    `;

    try {
      window.document.head.appendChild(s);
    } catch (e) {
      clearTimeout(to);
      try { dom.window.close(); } catch (ex) {}
      reject(e);
      return;
    }

    const poll = setInterval(() => {
      try {
        if (dom.window.__d) {
          clearInterval(poll);
          clearTimeout(to);
          const result = dom.window.__r;
          const err = dom.window.__e;
          try { dom.window.close(); } catch (ex) {}
          if (err) {
            reject(new Error(err));
          } else {
            resolve(result);
          }
        }
      } catch (e) {
        clearInterval(poll);
        clearTimeout(to);
        try { dom.window.close(); } catch (ex) {}
        reject(e);
      }
    }, 100);
  });
}

async function buildHashHeader(encodedChallenge) {
  const solved = await solveChallenge(encodedChallenge);
  if (!solved) throw new Error('Challenge returned null result');

  if (solved.client_hashes && Array.isArray(solved.client_hashes)) {
    solved.client_hashes = solved.client_hashes.map(v => sha256b64(v));
  }

  return Buffer.from(JSON.stringify(solved)).toString('base64');
}

async function chat(messages, model = 'gpt-4o-mini') {
  const MAX_RETRIES = 4;
  let lastError;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const { vqd4, hashChallenge, cookie } = await getTokens();
      if (!hashChallenge) throw new Error('No hash challenge from DuckDuckGo status endpoint');

      const solvedB64 = await buildHashHeader(hashChallenge);

      const headers = {
        'accept': 'text/event-stream',
        'accept-language': 'en-US,en;q=0.9',
        'content-type': 'application/json',
        'User-Agent': UA,
        'origin': 'https://duckduckgo.com',
        'referer': 'https://duckduckgo.com/',
        'sec-ch-ua': '"Not A(Brand";v="8", "Chromium";v="133", "Google Chrome";v="133"',
        'sec-ch-ua-mobile': '?0',
        'sec-ch-ua-platform': '"Windows"',
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'same-origin',
        'x-vqd-hash-1': solvedB64,
        'Cookie': cookie,
      };
      if (vqd4) headers['x-vqd-4'] = vqd4;

      const r = await axios.post(
        CHAT_URL,
        { model, messages },
        { headers, timeout: 60000, responseType: 'text', validateStatus: () => true }
      );

      if (r.status !== 200) {
        const body = String(r.data || '');
        const errObj = (() => { try { return JSON.parse(body); } catch { return {}; } })();
        const errType = errObj.type || body.slice(0, 100);
        if ((errType === 'ERR_CHALLENGE' || errType === 'ERR_BN_LIMIT') && attempt < MAX_RETRIES) {
          lastError = new Error(`${errType} (attempt ${attempt})`);
          await new Promise(r => setTimeout(r, 1500 * attempt));
          continue;
        }
        throw new Error(`DuckDuckGo AI HTTP ${r.status}: ${errType}`);
      }

      let text = '';
      for (const line of String(r.data || '').split('\n')) {
        if (line.startsWith('data: ') && line.trim() !== 'data: [DONE]') {
          try {
            const d = JSON.parse(line.slice(6));
            if (d.message) text += d.message;
          } catch {}
        }
      }

      if (!text) throw new Error('DuckDuckGo AI returned empty response');
      return text;

    } catch (e) {
      lastError = e;
      if (attempt < MAX_RETRIES && (
        e.message.includes('challenge') ||
        e.message.includes('contentDocument') ||
        e.message.includes('ERR_CHALLENGE') ||
        e.message.includes('ERR_BN_LIMIT') ||
        e.message.includes('null')
      )) {
        await new Promise(r => setTimeout(r, 1500 * attempt));
        continue;
      }
      throw e;
    }
  }

  throw lastError || new Error('DuckDuckGo AI failed after all retries');
}

module.exports = { chat };
