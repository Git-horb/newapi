const axios = require("axios");
const cheerio = require("cheerio");

const BASE_URL = "https://fbdown.to";
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Referer": BASE_URL + "/",
  "Origin": BASE_URL
};

async function getTokens() {
  const res = await axios.get(BASE_URL + "/", { headers: HEADERS, timeout: 15000 });
  const $ = cheerio.load(res.data);
  let token = "", exp = "";
  $("script").each((_, el) => {
    const content = $(el).html() || "";
    const tMatch = content.match(/k_token="([^"]+)"/);
    const eMatch = content.match(/k_exp="([^"]+)"/);
    if (tMatch) token = tMatch[1];
    if (eMatch) exp = eMatch[1];
  });
  if (!token || !exp) throw new Error("Failed to retrieve session tokens from fbdown.to");
  return { token, exp };
}

async function fetchFacebookV2(url) {
  if (!url) throw new Error("URL is required");

  const { token, exp } = await getTokens();

  const res = await axios.post(
    BASE_URL + "/api/ajaxSearch",
    new URLSearchParams({ q: url, lang: "en", token, exp }),
    {
      headers: { ...HEADERS, "Content-Type": "application/x-www-form-urlencoded" },
      timeout: 15000
    }
  );

  if (res.data.status !== "ok" || !res.data.data) {
    throw new Error("No data returned from fbdown.to");
  }

  const $ = cheerio.load(res.data.data);

  const thumbnail = $(".thumbnail img").attr("src") || null;
  const title = $(".thumbnail h3").text().trim() || "Facebook Video";
  const duration = $(".thumbnail p").first().text().trim() || null;

  const qualities = [];
  $("table tbody tr").each((_, row) => {
    const quality = $(row).find("td.video-quality").text().trim();
    const downloadUrl = $(row).find("td a[href]").attr("href");
    if (quality && downloadUrl && downloadUrl.startsWith("http")) {
      qualities.push({ quality, url: downloadUrl });
    }
  });

  return { title, duration, thumbnail, qualities };
}

module.exports = { fetchFacebookV2 };
