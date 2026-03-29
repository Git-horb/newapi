const axios = require("axios");
const cheerio = require("cheerio");

async function googleImage(query, options = {}) {
    if (!query) throw new Error("Query is required");

    const {
        safeSearch = "off"
    } = options;

    const params = {
        q: query,
        first: 1,
        count: 35,
        adlt: (safeSearch === "on" || safeSearch === "active") ? "on" : "off",
        form: "IRFLTR",
    };

    const response = await axios.get("https://www.bing.com/images/async", {
        params,
        headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36",
            "Referer": "https://www.bing.com/",
            "Accept-Language": "en-US,en;q=0.9",
        },
        timeout: 15000,
        validateStatus: () => true,
    });

    if (response.status !== 200) throw new Error(`Image search failed: ${response.status}`);

    const $ = cheerio.load(response.data);
    const images = [];

    $("a.iusc").each((i, el) => {
        const mAttr = $(el).attr("m");
        if (!mAttr) return;
        try {
            const parsed = JSON.parse(mAttr);
            if (parsed.murl) {
                images.push({
                    url: parsed.murl,
                    thumbnail: parsed.turl || null,
                    title: parsed.t || null,
                    width: parsed.mw || null,
                    height: parsed.mh || null,
                });
            }
        } catch (_) {}
    });

    return {
        status: 200,
        query,
        safeSearch,
        count: images.length,
        images
    };
}

module.exports = { googleImage };
