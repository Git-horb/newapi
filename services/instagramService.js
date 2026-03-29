const axios = require("axios");
const qs = require("qs");
const cheerio = require("cheerio");

async function fetchInstagram(url) {
  if (!url) throw new Error("URL is required");

  // Determine which indown.io page to use based on URL
  let targetPath = "/en1";
  if (url.includes("/p/") || url.includes("/reels/") || url.includes("/reel/")) {
    targetPath = "/photo";
  }

  const session = axios.create({
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
      "Accept-Language": "en-US,en;q=0.9",
      "Cache-Control": "no-cache",
      "Pragma": "no-cache",
      "Referer": "https://indown.io/",
    },
    jar: true,
  });

  try {
    // Step 1: Get Token
    const initialResponse = await session.get(`https://indown.io${targetPath}`);
    const $ = cheerio.load(initialResponse.data);
    
    // Check for different token names as a fallback
    const token = $('input[name="_token"]').val() || $('input[name="token"]').val();
    const cookies = initialResponse.headers["set-cookie"];

    if (!token) {
      // Fallback to home page if /photo fails
      if (targetPath === "/photo") {
         const homeResponse = await session.get("https://indown.io/");
         const $home = cheerio.load(homeResponse.data);
         const homeToken = $home('input[name="_token"]').val() || $home('input[name="token"]').val();
         if (homeToken) {
            return await processDownload(session, homeToken, url, "/", homeResponse.headers["set-cookie"]);
         }
      }
      console.log("DEBUG: HTML structure during token failure:", initialResponse.data.substring(0, 500));
      throw new Error(`Failed to retrieve Instagram downloader token from ${targetPath}`);
    }

    return await processDownload(session, token, url, targetPath, cookies);
  } catch (err) {
    throw new Error(`Instagram downloader failed: ${err.message}`);
  }
}

async function processDownload(session, token, url, targetPath, cookies) {
  try {
    const postData = qs.stringify({
      referer: `https://indown.io${targetPath}`,
      locale: "en",
      _token: token,
      link: url,
    });

    const downloadResponse = await session.post("https://indown.io/download", postData, {
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Referer": `https://indown.io${targetPath}`,
        "Cookie": cookies ? cookies.map(c => c.split(";")[0]).join("; ") : "",
      },
      timeout: 20000,
    });

    const body = downloadResponse.data;
    const $result = cheerio.load(body);
    
    const media = [];

    // Search for all possible download buttons/links in the result area
    $result('#result a[href*="cdninstagram.com"], #result a.download-button, #result a.btn-download').each((i, element) => {
      const href = $result(element).attr("href");
      if (href && !media.includes(href)) {
        media.push(href);
      }
    });

    // Strategy 2: Extract all high-quality download buttons
    if (media.length === 0) {
      $result("a[href*='cdninstagram.com'], a.download-button, a.btn-download").each((i, element) => {
        const href = $result(element).attr("href");
        if (href && !media.includes(href) && (href.includes("https://") || href.includes("http://"))) {
          media.push(href);
        }
      });
    }

    // Strategy 3: Check for specific "Download" links with rel="nofollow"
    if (media.length === 0) {
      $result('a[rel="nofollow"]').each((i, element) => {
        const href = $result(element).attr("href");
        if (href && (href.includes("cdninstagram.com") || href.includes("scontent")) && !media.includes(href)) {
          media.push(href);
        }
      });
    }

    // Strategy 4: Deep Search via Regex for any CDN URL in the response body
    if (media.length === 0) {
      const cdnRegex = /https?:\/\/(?:[a-z0-9-]+\.)*(?:cdninstagram\.com|fbcdn\.net)\/[^"'\s\\]+/g;
      const matches = body.match(cdnRegex);
      if (matches) {
        matches.forEach(m => {
          const decoded = m.replace(/&amp;/g, '&')
                          .replace(/\\u0026/g, '&')
                          .replace(/\\/g, '');
          
          const cleanUrl = decoded.split(/[ "']/)[0];
          if (!media.includes(cleanUrl)) {
            media.push(cleanUrl);
          }
        });
      }
    }

    // Strategy 5: Generic link search for anything that looks like a download link
    if (media.length === 0) {
      $result("a[href]").each((i, element) => {
        const href = $result(element).attr("href");
        if (href) {
           const cleanHref = href.split(/[ "']/)[0];
           if ((cleanHref.includes("download") || cleanHref.includes(".mp4") || cleanHref.includes(".jpg") || cleanHref.includes("scontent") || cleanHref.includes("cdninstagram")) && cleanHref.startsWith("http")) {
             if (!media.includes(cleanHref)) {
               media.push(cleanHref);
             }
           }
        }
      });
    }

    // Strategy 6: Search for any URL in the body that might be the media link
    if (media.length === 0) {
      const genericUrlRegex = /https?:\/\/[^\s"'<>\\]+/g;
      const allUrls = body.match(genericUrlRegex);
      if (allUrls) {
        allUrls.forEach(u => {
          const cleanUrl = u.replace(/&amp;/g, '&').replace(/\\u0026/g, '&').replace(/\\/g, '').split(/[ "']/)[0];
          if ((cleanUrl.includes("cdninstagram.com") || cleanUrl.includes("scontent") || cleanUrl.includes("fbcdn.net")) && !media.includes(cleanUrl)) {
            media.push(cleanUrl);
          }
        });
      }
    }

    if (media.length > 0) {
      // Filter out indown.io proxy links and keep only direct CDN links
      const filteredMedia = media.filter(link => !link.includes("indown.io/fetch"));
      
      console.log(`DEBUG: Found ${filteredMedia.length} filtered media items.`);
      
      // Reels prioritization
      const videoSrc = $result("video.img-fluid source").attr("src");
      if (videoSrc && (url.includes("/reel/") || url.includes("/reels/"))) {
        return videoSrc;
      }
      return filteredMedia.length === 1 ? filteredMedia[0] : filteredMedia;
    }

    // Video check (Single)
    const videoSrc = $result("video.img-fluid source").attr("src");
    if (videoSrc) {
      console.log("DEBUG: Found Video Source:", videoSrc);
      return videoSrc;
    }

    // Fallback/Image check (Single)
    const downloadBtn = $result("a.download-button").attr("href");
    if (downloadBtn) {
      console.log("DEBUG: Found Download Button (Image/Fallback):", downloadBtn);
      return downloadBtn;
    }

    console.log("DEBUG: No download link found in the HTML response.");
    throw new Error("Failed to find Instagram download link");
  } catch (err) {
    throw err;
  }
}

module.exports = { fetchInstagram };
