const axios = require('axios');
const fs = require('fs');
const path = require('path');
const FormData = require('form-data');
const os = require('os');

const VALID_SCALES = ['2', '4'];

async function getToken() {
  const { data: html } = await axios.get('https://www.iloveimg.com/upscale-image', {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36'
    }
  });
  const token = html.match(/"token":"(eyJ[^"]+)"/)?.[1];
  const task = html.match(/ilovepdfConfig\.taskId\s*=\s*'([^']+)'/)?.[1];
  if (!token || !task) throw new Error('Failed to get upscale token');
  return { token, task };
}

async function downloadImage(url) {
  const { data, headers } = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 30000,
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
    }
  });

  const contentType = headers['content-type'] || '';
  let ext = '.jpg';
  if (contentType.includes('png')) ext = '.png';
  else if (contentType.includes('webp')) ext = '.webp';
  else if (contentType.includes('gif')) ext = '.gif';

  const filename = `upscale_${Date.now()}${ext}`;
  const tmpPath = path.join(os.tmpdir(), filename);
  fs.writeFileSync(tmpPath, Buffer.from(data));
  return { tmpPath, filename };
}

async function uploadImage(filePath, filename, token, task) {
  const form = new FormData();
  form.append('name', filename);
  form.append('chunk', '0');
  form.append('chunks', '1');
  form.append('task', task);
  form.append('preview', '1');
  form.append('v', 'web.0');
  form.append('file', fs.createReadStream(filePath));

  const { data } = await axios.post('https://api29g.iloveimg.com/v1/upload', form, {
    headers: {
      ...form.getHeaders(),
      Authorization: `Bearer ${token}`,
      Origin: 'https://www.iloveimg.com',
      Referer: 'https://www.iloveimg.com/'
    },
    timeout: 60000
  });

  return data.server_filename;
}

async function processUpscale(serverFilename, token, task, scale) {
  const form = new FormData();
  form.append('task', task);
  form.append('server_filename', serverFilename);
  form.append('scale', scale);

  const { data } = await axios.post('https://api29g.iloveimg.com/v1/upscale', form, {
    headers: {
      ...form.getHeaders(),
      Authorization: `Bearer ${token}`,
      Origin: 'https://www.iloveimg.com',
      Referer: 'https://www.iloveimg.com/'
    },
    responseType: 'arraybuffer',
    timeout: 120000
  });

  return Buffer.from(data);
}

async function upscale(imageUrl, scale = '2') {
  if (!VALID_SCALES.includes(String(scale))) {
    throw new Error('Invalid scale. Use 2 or 4');
  }

  const { token, task } = await getToken();
  const { tmpPath, filename } = await downloadImage(imageUrl);

  try {
    const serverFilename = await uploadImage(tmpPath, filename, token, task);
    const result = await processUpscale(serverFilename, token, task, scale);
    return result;
  } finally {
    try { fs.unlinkSync(tmpPath); } catch {}
  }
}

module.exports = { upscale };
