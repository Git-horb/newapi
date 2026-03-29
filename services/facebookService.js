const cloudscraper = require("cloudscraper");
const cheerio = require("cheerio");

async function fetchFacebook(url) {
  if (!url) throw new Error("URL is required");

  try {
    const response = await cloudscraper.post("https://fdown.net/download.php", {
      formData: { URLz: url }
    });

    const $ = cheerio.load(response);
    const downloadUrl = $("a.btn.btn-primary.btn-sm").attr("href");

    return downloadUrl || false;
  } catch (err) {
    return false;
  }
}

module.exports = { fetchFacebook };
