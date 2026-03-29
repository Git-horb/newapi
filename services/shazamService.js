const { Shazam } = require('node-shazam');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const shazam = new Shazam();
const TEMP_DIR = require('os').tmpdir();

function getExtFromUrl(url, contentType) {
  const extMap = {
    'audio/mpeg': '.mp3',
    'audio/mp3': '.mp3',
    'audio/mp4': '.m4a',
    'audio/x-m4a': '.m4a',
    'audio/aac': '.m4a',
    'audio/wav': '.wav',
    'audio/x-wav': '.wav',
    'audio/ogg': '.ogg',
    'audio/flac': '.flac',
    'video/mp4': '.mp4',
  };
  if (contentType) {
    const ct = contentType.split(';')[0].trim().toLowerCase();
    if (extMap[ct]) return extMap[ct];
  }
  const urlPath = url.split('?')[0].toLowerCase();
  const urlExts = {
    '.m4a': '.m4a', '.mp4': '.mp4', '.wav': '.wav', '.ogg': '.ogg',
    '.flac': '.flac', '.aac': '.m4a', '.opus': '.opus', '.webm': '.webm',
    '.wma': '.wma', '.amr': '.amr', '.3gp': '.3gp', '.mkv': '.mkv',
  };
  for (const [ext, mapped] of Object.entries(urlExts)) {
    if (urlPath.endsWith(ext)) return mapped;
  }
  return '.mp3';
}

async function recognizeSong(audioUrl) {
  let tempFile = null;

  try {
    const response = await axios.get(audioUrl, {
      responseType: 'arraybuffer',
      timeout: 30000,
      maxContentLength: 50 * 1024 * 1024,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    const ext = getExtFromUrl(audioUrl, response.headers['content-type']);
    tempFile = path.join(TEMP_DIR, `shazam_${crypto.randomBytes(8).toString('hex')}${ext}`);
    fs.writeFileSync(tempFile, Buffer.from(response.data));

    const result = await shazam.fromFilePath(tempFile, false, 'en-US');

    if (!result || !result.track) {
      if (result?.matches?.length) {
        return { identified: false, message: 'Audio was matched but track info unavailable. Try a longer or clearer sample.' };
      }
      return { identified: false, message: 'Could not identify the song. Try a clearer audio sample (at least 5-10 seconds of music).' };
    }

    const track = result.track;
    const songMeta = track.sections?.find(s => s.type === 'SONG')?.metadata || [];

    return {
      identified: true,
      title: track.title || null,
      artist: track.subtitle || null,
      album: songMeta.find(m => m.title === 'Album')?.text || null,
      year: songMeta.find(m => m.title === 'Released')?.text || null,
      label: songMeta.find(m => m.title === 'Label')?.text || null,
      genre: track.genres?.primary || null,
      shazam_url: track.url || null,
      apple_music_url: track.hub?.actions?.find(a => a.type === 'uri')?.uri || null,
      cover_art: track.images?.coverart || null,
      background: track.images?.background || null,
      preview_url: track.hub?.actions?.find(a => a.type === 'uri' && a.uri?.includes('audio'))?.uri || null
    };
  } finally {
    if (tempFile) {
      try { fs.unlinkSync(tempFile); } catch {}
    }
  }
}

async function searchSong(query) {
  try {
    const url = `https://www.shazam.com/services/amapi/v1/catalog/US/search?term=${encodeURIComponent(query)}&types=songs&limit=10`;
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
        'Accept': 'application/json'
      },
      timeout: 15000
    });

    const songs = response.data?.results?.songs?.data || [];

    if (!songs.length) {
      return { found: false, message: 'No songs found matching that query.' };
    }

    return {
      found: true,
      results: songs.map(song => {
        const attr = song.attributes || {};
        const artworkUrl = attr.artwork?.url?.replace('{w}', '400').replace('{h}', '400') || null;
        return {
          title: attr.name || null,
          artist: attr.artistName || null,
          album: attr.albumName || null,
          genre: attr.genreNames?.[0] || null,
          release_date: attr.releaseDate || null,
          duration_ms: attr.durationInMillis || null,
          preview_url: attr.previews?.[0]?.url || null,
          cover_art: artworkUrl,
          apple_music_url: attr.url || null
        };
      })
    };
  } catch (error) {
    throw new Error(`Search failed: ${error.message}`);
  }
}

module.exports = { recognizeSong, searchSong };
