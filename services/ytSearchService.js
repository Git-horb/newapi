const yts = require('yt-search');
const { convertYouTube } = require('./ytmp3Service');

async function searchYouTube(query, limit = 10) {
  if (!query) throw new Error('Search query is required');

  const result = await yts(query);
  const videos = (result.videos || []).slice(0, limit);

  if (!videos.length) {
    return { found: false, message: 'No videos found for that query.' };
  }

  return {
    found: true,
    results: videos.map(v => ({
      id: v.videoId,
      title: v.title,
      author: v.author?.name || null,
      duration: v.timestamp || null,
      duration_seconds: v.seconds || null,
      views: v.views || 0,
      uploaded: v.ago || null,
      url: v.url,
      thumbnail: v.thumbnail || `https://i.ytimg.com/vi/${v.videoId}/hq720.jpg`
    }))
  };
}

async function ytPlay(query, format = 'mp3', quality = '128k') {
  if (!query) throw new Error('Search query is required');

  const result = await yts(query);
  const video = result.videos?.[0];

  if (!video) {
    throw new Error('No videos found for that query.');
  }

  const downloadResult = await convertYouTube(video.url, format, quality);

  return {
    title: downloadResult.title,
    channel: downloadResult.author,
    duration: downloadResult.duration,
    thumbnail: downloadResult.thumbnail,
    videoId: video.videoId,
    videoUrl: video.url,
    downloadUrl: downloadResult.downloadUrl,
    filename: downloadResult.filename,
    format,
    quality
  };
}

async function ytVideo(query, quality = '720p') {
  if (!query) throw new Error('Search query is required');

  const result = await yts(query);
  const video = result.videos?.[0];

  if (!video) {
    throw new Error('No videos found for that query.');
  }

  const downloadResult = await convertYouTube(video.url, 'mp4', quality);

  return {
    title: downloadResult.title,
    channel: downloadResult.author,
    duration: downloadResult.duration,
    thumbnail: downloadResult.thumbnail,
    videoId: video.videoId,
    videoUrl: video.url,
    downloadUrl: downloadResult.downloadUrl,
    filename: downloadResult.filename,
    format: 'mp4',
    quality
  };
}

module.exports = { searchYouTube, ytPlay, ytVideo };
