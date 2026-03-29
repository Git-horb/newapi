const WebSocket = require('ws');

const BASE = 'https://ssyou.online';

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
  'Content-Type': 'application/x-www-form-urlencoded',
  'sec-ch-ua': '"Chromium";v="139", "Not;A=Brand";v="99"',
  'sec-ch-ua-mobile': '?1',
  'sec-ch-ua-platform': '"Android"',
  'origin': BASE,
  'sec-fetch-site': 'same-origin',
  'sec-fetch-mode': 'navigate',
  'sec-fetch-dest': 'document',
  'referer': BASE + '/en12/',
  'accept-language': 'id-ID,id;q=0.9,en-AU;q=0.8,en;q=0.7,en-US;q=0.6'
};

const VALID_QUALITIES = ['144', '240', '360', '480', '720', '1080', 'audio'];

function waitForRender(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);

    ws.on('message', (raw) => {
      const data = JSON.parse(raw.toString());
      if (data.status === 'done' && data.output) {
        ws.close();
        resolve(data.output.url);
      } else if (data.error) {
        ws.close();
        const errMsg = typeof data.error === 'string' ? data.error : JSON.stringify(data.error);
        reject(new Error(errMsg));
      }
    });

    ws.on('error', () => reject(new Error('WebSocket error')));

    setTimeout(() => {
      ws.close();
      reject(new Error('WebSocket timeout'));
    }, 120000);
  });
}

async function fetchPageData(url) {
  const r = await fetch(`${BASE}/yt-video-detail/`, {
    method: 'POST',
    headers: HEADERS,
    body: new URLSearchParams({ videoURL: url }).toString()
  });

  const html = await r.text();

  const titleMatch = html.match(/<div class="col-lg-12 col-md-12 col-sm-12 videoTitle"[^>]*>\s*(.*?)\s*<\/div>/);
  const thumbMatch = html.match(/<img class="thumbnail" src="([^"]+)"/);
  const durationMatch = html.match(/<label class="duration">Duration: ([^<]+)<\/label>/);
  const videoIdMatch = html.match(/name="video_id" value="([^"]+)"/);

  // Nonce is now inside a JSON object: {"nonce":"abc123",...}
  const nonceMatch = html.match(/"nonce":"([^"]+)"/);

  const formatUrlsMatch = html.match(/let cachedFormatUrls = ({[\s\S]*?});/);
  const audioUrlMatch = html.match(/cachedFormatUrls\['audio'\]\s*=\s*'([^']+)'/) ||
                        html.match(/const audioUrl\s*=\s*'([^']+)'/);

  const title = titleMatch ? titleMatch[1].trim() : 'Unknown Title';
  const thumbnail = thumbMatch ? thumbMatch[1] : null;
  const duration = durationMatch ? durationMatch[1] : null;
  const videoId = videoIdMatch ? videoIdMatch[1] : null;
  const nonce = nonceMatch ? nonceMatch[1] : '';
  const audioUrl = audioUrlMatch ? audioUrlMatch[1] : null;

  let formats = {};
  if (formatUrlsMatch) {
    const urlRegex = /'([^']+)'\s*:\s*'([^']+)'/g;
    let m;
    while ((m = urlRegex.exec(formatUrlsMatch[1])) !== null) {
      formats[m[1]] = m[2];
    }
  }

  return { title, thumbnail, duration, videoId, nonce, audioUrl, formats };
}

async function ssyoutube(url, resolution = '720') {
  if (!VALID_QUALITIES.includes(resolution)) {
    throw new Error(`Invalid quality. Valid options: ${VALID_QUALITIES.join(', ')}`);
  }

  const { title, thumbnail, duration, videoId, nonce, audioUrl, formats } = await fetchPageData(url);

  const ajaxHeaders = {
    ...HEADERS,
    'Accept': 'application/json, text/javascript, */*; q=0.01',
    'x-wp-nonce': nonce
  };

  // MP3 — use the direct audio stream from the page
  if (resolution === 'audio') {
    if (!audioUrl) throw new Error('No audio stream found for this video');

    let downloadUrl = audioUrl;

    // Try to get a proxied URL so it's not a raw googlevideo link
    try {
      const proxyReq = await fetch(`${BASE}/wp-admin/admin-ajax.php`, {
        method: 'POST',
        headers: ajaxHeaders,
        body: new URLSearchParams({
          action: 'wp_get_proxied_url',
          targetUrl: audioUrl
        }).toString()
      });
      const proxyJson = await proxyReq.json();
      if (proxyJson.success && proxyJson.data && proxyJson.data.proxiedUrl) {
        downloadUrl = proxyJson.data.proxiedUrl;
      }
    } catch (_) {}

    return { title, thumbnail, duration, resolution, downloadUrl };
  }

  // MP4 — WebSocket render flow
  const resKey = `${resolution}p`;
  if (!formats[resKey]) {
    const available = Object.keys(formats).filter(k => k.endsWith('p')).join(', ');
    throw new Error(`Resolution ${resKey} not available for this video. Available: ${available || 'none'}`);
  }

  const serverReq = await fetch('https://fpa-balancer.flashydl.space/get-server');
  const wsHost = (await serverReq.text()).trim();

  const renderId = `${videoId}_${resKey}`;
  if (!audioUrl) throw new Error('No audio stream found for this video');

  const mergeData = {
    id: renderId,
    ttl: 3600000,
    inputs: [
      {
        url: formats[resKey],
        ext: 'mp4',
        chunkDownload: { type: 'header', size: 52428800, concurrency: 3 }
      },
      {
        url: audioUrl,
        ext: 'm4a'
      }
    ],
    output: {
      ext: 'mp4',
      downloadName: `${title}_${resKey}.mp4`,
      chunkUpload: { size: 209715200, concurrency: 3 }
    },
    operation: { type: 'replace_audio_in_video' }
  };

  await fetch(`${BASE}/wp-admin/admin-ajax.php`, {
    method: 'POST',
    headers: ajaxHeaders,
    body: new URLSearchParams({
      action: 'process_video_merge',
      nonce,
      request_data: JSON.stringify(mergeData)
    }).toString()
  });

  const wsUrl = `wss://${wsHost}/pub/render/status_ws/${renderId}`;
  const m3u8Url = await waitForRender(wsUrl);

  let downloadUrl = m3u8Url;
  try {
    const proxyReq = await fetch(`${BASE}/wp-admin/admin-ajax.php`, {
      method: 'POST',
      headers: ajaxHeaders,
      body: new URLSearchParams({
        action: 'wp_get_proxied_url',
        targetUrl: m3u8Url
      }).toString()
    });
    const proxyJson = await proxyReq.json();
    if (proxyJson.success && proxyJson.data && proxyJson.data.proxiedUrl) {
      downloadUrl = proxyJson.data.proxiedUrl;
    }
  } catch (_) {}

  return { title, thumbnail, duration, resolution, downloadUrl };
}

module.exports = { ssyoutube };
