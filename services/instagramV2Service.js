const axios = require("axios");
const crypto = require("crypto");

async function fetchInstagramV2(url) {
  if (!url) throw new Error("URL is required");

  try {
    const encUrl = (text) => {
      const key = Buffer.from("qwertyuioplkjhgf", "utf-8");
      const cipher = crypto.createCipheriv("aes-128-ecb", key, null);
      cipher.setAutoPadding(true);
      let encrypted = cipher.update(text, "utf-8", "hex");
      encrypted += cipher.final("hex");
      return encrypted;
    };

    const encLink = encUrl(url);

    const response = await axios({
      method: "get",
      url: "https://api.videodropper.app/allinone",
      timeout: 15000,
      headers: {
        accept: "*/*",
        "accept-language": "en-US,en;q=0.9",
        origin: "https://fastvideosave.net",
        referer: "https://fastvideosave.net/",
        "sec-fetch-dest": "empty",
        "sec-fetch-mode": "cors",
        "sec-fetch-site": "cross-site",
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        url: encLink,
      },
    });

    const data = response.data;

    if (!data || (!data.video && !data.image && !data.medias && !data.url)) {
      throw new Error("No media found in response");
    }

    const media = [];

    if (data.video && Array.isArray(data.video)) {
      data.video.forEach((item) => {
        if (item.video) {
          media.push(item.video);
        }
      });
    }

    if (data.image && Array.isArray(data.image)) {
      data.image.forEach((imgUrl) => {
        if (imgUrl && !media.includes(imgUrl)) {
          media.push(imgUrl);
        }
      });
    }

    if (data.medias && Array.isArray(data.medias)) {
      data.medias.forEach((item) => {
        if (item.url && !media.includes(item.url)) {
          media.push(item.url);
        }
      });
    }

    if (media.length === 0 && data.url) {
      media.push(data.url);
    }

    if (media.length === 0 && typeof data.image === "string") {
      media.push(data.image);
    }

    if (media.length === 0) {
      throw new Error("Failed to find Instagram download link");
    }

    return media.length === 1 ? media[0] : media;
  } catch (err) {
    throw new Error(`Instagram V2 downloader failed: ${err.message}`);
  }
}

module.exports = { fetchInstagramV2 };
