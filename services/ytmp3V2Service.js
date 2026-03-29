const axios = require('axios');

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
  'Referer': 'https://loader.to/'
};

const FORMATS = {
  mp3: 'mp3',
  '144p': '144',
  '240p': '240',
  '360p': '360',
  '480p': '480',
  '720p': '720',
  '1080p': '1080'
};

async function poll(progressUrl, maxAttempts = 40) {
  for (let i = 0; i < maxAttempts; i++) {
    const { data } = await axios.get(progressUrl, { headers: HEADERS });

    if (data.download_url) {
      return data.download_url;
    }

    if (data.progress === 1000 && data.text === 'Finished') {
      throw new Error('Finished but no download URL returned');
    }

    if (data.text === 'Failed' || data.text === 'Error') {
      throw new Error('Conversion failed on remote server');
    }

    await new Promise(r => setTimeout(r, 1500));
  }
  throw new Error('Conversion timed out after ' + maxAttempts + ' attempts');
}

async function loaderDownload(ytUrl, format = 'mp3') {
  const formatCode = FORMATS[format];
  if (!formatCode) {
    throw new Error('Invalid format. Valid: ' + Object.keys(FORMATS).join(', '));
  }

  const { data: meta } = await axios.get('https://www.youtube.com/oembed', {
    params: { url: ytUrl, format: 'json' }
  });

  const initUrl = `https://loader.to/ajax/download.php?format=${formatCode}&url=${encodeURIComponent(ytUrl)}`;
  const { data: initData } = await axios.get(initUrl, { headers: HEADERS });

  if (!initData.success || !initData.id) {
    throw new Error('Failed to start conversion');
  }

  const progressUrl = `https://loader.to/ajax/progress.php?id=${initData.id}`;
  const downloadUrl = await poll(progressUrl);

  return {
    title: meta.title,
    channel: meta.author_name,
    thumbnail: meta.thumbnail_url,
    downloadUrl,
    format,
    filename: `${meta.title.replace(/[^\w\s-]/gi, '')}.${format === 'mp3' ? 'mp3' : 'mp4'}`
  };
}

async function ytmp3V2(url) {
  if (!url) throw new Error('YouTube URL is required');
  return loaderDownload(url, 'mp3');
}

async function ytmp4V2(url, quality = '720p') {
  if (!url) throw new Error('YouTube URL is required');
  return loaderDownload(url, quality);
}

module.exports = { ytmp3V2, ytmp4V2 };
