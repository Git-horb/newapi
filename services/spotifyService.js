const axios = require("axios");
const cheerio = require("cheerio");

/**
 * Spotify Downloader service using spotmate.online
 * Ported from Python logic provided by user
 */
async function fetchSpotify(url) {
  if (!url || typeof url !== "string") {
    throw new Error("A valid Spotify URL must be provided");
  }

  const session = axios.create({
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7"
    }
  });

  try {
    // Step 1: Get CSRF Token
    const initialResponse = await session.get("https://spotmate.online/en1");
    const $ = cheerio.load(initialResponse.data);
    const csrfToken = $('meta[name="csrf-token"]').attr("content");
    const cookies = initialResponse.headers["set-cookie"];

    if (!csrfToken) {
      throw new Error("Failed to retrieve CSRF token from spotmate.online");
    }

    if (cookies) {
      session.defaults.headers["Cookie"] = cookies.map(c => c.split(";")[0]).join("; ");
    }
    session.defaults.headers["X-Csrf-Token"] = csrfToken;
    session.defaults.headers["Referer"] = "https://spotmate.online/en1";
    session.defaults.headers["Origin"] = "https://spotmate.online";

    // Step 2: Convert URL
    let convertResponse;
    let attempts = 0;
    const maxAttempts = 15;

    while (attempts < maxAttempts) {
      try {
        convertResponse = await session.post("https://spotmate.online/convert", {
          urls: url
        });
      } catch (postErr) {
        console.error(`Post request failed (Attempt ${attempts + 1}):`, postErr.message);
        attempts++;
        if (attempts < maxAttempts) {
          await new Promise(resolve => setTimeout(resolve, 5000));
          continue;
        }
        throw postErr;
      }

      console.log(`Convert Response (Attempt ${attempts + 1}):`, convertResponse.data);

      if (convertResponse.status === 200) {
        // Normalize response data
        const data = convertResponse.data;
        const status = data.status;
        const taskId = data.task_id;
        const downloadUrl = data.url;
        const isError = data.error === true;

        if (status === "queued" || isError) {
          if (taskId) {
            console.log(`Task queued/error with task_id: ${taskId}, polling...`);
            let pollAttempts = 0;
            const maxPollAttempts = 30;
            
            while (pollAttempts < maxPollAttempts) {
              await new Promise(resolve => setTimeout(resolve, 3000));
              try {
                const pollResponse = await session.get(`https://spotmate.online/task/${taskId}`);
                console.log(`Polling task ${taskId} (Attempt ${pollAttempts + 1}):`, pollResponse.data);
                
                if (pollResponse.status === 200) {
                  if (pollResponse.data.status === "completed" && pollResponse.data.url) {
                    return pollResponse.data.url.replace(/\\/g, "");
                  }
                  if (pollResponse.data.status === "failed") {
                    break; 
                  }
                }
              } catch (pollErr) {
                console.error(`Polling request failed: ${pollErr.message}`);
              }
              pollAttempts++;
            }
          } else {
            console.log("Service reported queued/error status without task_id, retrying conversion request...");
          }
        } else if (downloadUrl) {
          return downloadUrl.replace(/\\/g, "");
        } else {
          console.log("Unexpected response format, retrying...");
        }
      } else {
        console.log(`Service returned status ${convertResponse.status}, retrying...`);
      }

      attempts++;
      if (attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
    }

    throw new Error("Failed to convert Spotify URL or service timed out after multiple retries");
  } catch (err) {
    if (err.response) {
      throw new Error(`Spotify downloader API error: ${err.response.status} ${err.response.statusText}`);
    }
    throw new Error(`Spotify downloader request failed: ${err.message}`);
  }
}

module.exports = { fetchSpotify };
