const axios = require('axios');
const crypto = require('crypto');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

// Decoded from zeemo.to's obfuscated getSignedRequestBody JS module:
// _s = hex(SHA-256(url + ts + SIGNING_SALT))
// ts = Date.now() - tsc  (≈ server time in ms, synced via /msec endpoint)
// _ts = hardcoded build-timestamp constant in the signing module
const SIGNING_SALT = '0de3cfc4c545358ecd0dd6abc7389bf16e289641d0cadc6e4bc6b2d28a7c3000';
const TS_BUILD_CONSTANT = 1773048546801; // 0x19cd1edc5f1

// ── Loader.to helpers (for MP3) ──────────────────────────────────────────────
const LOADER_HEADERS = {
  'User-Agent': UA,
  'Referer': 'https://loader.to/',
};

async function loaderPoll(id, maxAttempts = 40) {
  for (let i = 0; i < maxAttempts; i++) {
    const { data } = await axios.get(
      `https://loader.to/ajax/progress.php?id=${id}`,
      { headers: LOADER_HEADERS }
    );
    if (data.download_url) return data.download_url;
    if (data.text === 'Failed' || data.text === 'Error') throw new Error('MP3 conversion failed on remote server');
    await new Promise(r => setTimeout(r, 1500));
  }
  throw new Error('MP3 conversion timed out');
}

async function loaderMp3(ytUrl) {
  const [metaRes, initRes] = await Promise.all([
    axios.get('https://www.youtube.com/oembed', { params: { url: ytUrl, format: 'json' } }),
    axios.get(`https://loader.to/ajax/download.php?format=mp3&url=${encodeURIComponent(ytUrl)}`, { headers: LOADER_HEADERS }),
  ]);

  if (!initRes.data.success || !initRes.data.id) throw new Error('Failed to start MP3 conversion');

  const downloadUrl = await loaderPoll(initRes.data.id);
  const meta = metaRes.data;

  return {
    title: meta.title || '',
    channel: meta.author_name || '',
    duration: '',
    thumbnail: meta.thumbnail_url || '',
    format: 'mp3',
    downloadUrl,
    source: ytUrl,
  };
}

// ── Zeemo helpers (for MP4) ───────────────────────────────────────────────────
async function getSession() {
  const home = await axios.get('https://zeemo.to/', {
    headers: { 'User-Agent': UA },
    timeout: 20000,
    validateStatus: () => true,
  });
  const cookies = home.headers['set-cookie'] || [];
  const xsrfRaw = cookies.find(c => c.startsWith('XSRF-TOKEN='));
  const xsrf = xsrfRaw
    ? decodeURIComponent(xsrfRaw.split('=')[1].split(';')[0])
    : null;
  return { cookieHeader: cookies.map(c => c.split(';')[0]).join('; '), xsrf };
}

async function buildSignedBody(ytUrl) {
  const msecRes = await axios.get('https://zeemo.to/msec', {
    headers: { 'User-Agent': UA, 'Referer': 'https://zeemo.to/' },
    timeout: 8000,
  });
  const serverMs = Math.floor(msecRes.data.msec * 1000);
  const offset = Date.now() - serverMs;
  const tsc = Math.abs(offset) >= 60000 ? offset : 0;
  const ts = Date.now() - tsc;
  const _s = crypto.createHash('sha256')
    .update(ytUrl + String(ts) + SIGNING_SALT)
    .digest('hex');
  return { sf_url: ytUrl, ts: String(ts), _ts: String(TS_BUILD_CONSTANT), _tsc: String(tsc), _s };
}

async function zeemoConvert(ytUrl) {
  if (!ytUrl) throw new Error('YouTube URL is required');
  const [session, signedBody] = await Promise.all([getSession(), buildSignedBody(ytUrl)]);
  const { cookieHeader, xsrf } = session;

  const res = await axios.post(
    'https://zeemo.to/api/convert',
    new URLSearchParams(signedBody).toString(),
    {
      headers: {
        'User-Agent': UA,
        'Content-Type': 'application/x-www-form-urlencoded',
        'X-XSRF-TOKEN': xsrf || '',
        'X-Requested-With': 'XMLHttpRequest',
        'Referer': 'https://zeemo.to/',
        'Origin': 'https://zeemo.to',
        'Cookie': cookieHeader,
        'Accept': 'application/json',
      },
      timeout: 30000,
      validateStatus: () => true,
    }
  );

  const d = res.data;
  if (!d || !d.id) throw new Error('Conversion failed');
  return d;
}

// Follow du.sf-converter.com/convert redirect to get the actual NSF file URL
async function resolveConverterUrl(converterUrl) {
  try {
    const r = await axios.get(converterUrl, {
      headers: { 'User-Agent': UA, 'Referer': 'https://zeemo.to/' },
      maxRedirects: 0,
      timeout: 10000,
      validateStatus: () => true,
    });
    // Location may be relative or absolute
    const loc = r.headers['location'];
    if (!loc) return converterUrl; // fallback: return converter URL itself
    return loc.startsWith('http') ? loc : 'https://du.sf-converter.com' + loc;
  } catch {
    return converterUrl;
  }
}

function pickConverterUrl(urlArray, quality) {
  const q = String(quality).replace('p', '');

  // 1. Exact quality match via converter UI (du.sf-converter.com) → returns actual MP4
  const conv = urlArray.find(u => String(u.quality) === q && u.isConverterUI && u.type === 'mp4');
  if (conv) return conv.url;

  // 2. Directly downloadable combined stream at exact quality
  const direct = urlArray.find(u => String(u.quality) === q && u.downloadable && u.isBundle);
  if (direct) return direct.url;

  // 3. Nearest lower quality via converter UI
  const numQ = parseInt(q, 10);
  const lowerConv = urlArray
    .filter(u => u.isConverterUI && u.type === 'mp4' && parseInt(u.quality, 10) <= numQ)
    .sort((a, b) => parseInt(b.quality, 10) - parseInt(a.quality, 10));
  if (lowerConv.length) return lowerConv[0].url;

  // 4. Any converter UI link
  const anyConv = urlArray.find(u => u.isConverterUI);
  if (anyConv) return anyConv.url;

  // 5. Any downloadable combined stream
  const anyDirect = urlArray.find(u => u.downloadable && u.isBundle);
  return anyDirect ? anyDirect.url : null;
}

// ── Public API ────────────────────────────────────────────────────────────────
async function zeemoMp4(ytUrl, quality = '720') {
  const d = await zeemoConvert(ytUrl);
  const urlArray = Array.isArray(d.url) ? d.url : [];

  const converterUrl = pickConverterUrl(urlArray, quality);
  if (!converterUrl) throw new Error('No video stream found for quality: ' + quality);

  // Follow the redirect to get the actual file URL (nsf-*.sf-converter.com)
  const downloadUrl = converterUrl.includes('du.sf-converter.com/convert')
    ? await resolveConverterUrl(converterUrl)
    : converterUrl;

  const avail = [...new Set(
    urlArray
      .filter(u => u.type === 'mp4' && (u.isConverterUI || (u.downloadable && u.isBundle)))
      .map(u => u.quality + 'p')
  )];

  return {
    title: d.meta?.title || '',
    duration: d.meta?.duration || '',
    thumbnail: d.thumb || '',
    quality: quality + 'p',
    availableQualities: avail,
    downloadUrl,
    source: d.meta?.source || ytUrl,
  };
}

async function zeemoMp3(ytUrl) {
  if (!ytUrl) throw new Error('YouTube URL is required');
  // zeemo.to performs MP3 conversion client-side (browser FFmpeg WASM) with no
  // server-side API endpoint. We use the proven loader.to converter for MP3.
  return loaderMp3(ytUrl);
}

module.exports = { zeemoMp4, zeemoMp3 };
