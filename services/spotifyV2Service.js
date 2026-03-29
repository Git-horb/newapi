const axios = require("axios");

const SITE_URL   = "https://spotidown.app/en1";
const ACTION_URL = "https://spotidown.app/action";
const TRACK_URL  = "https://spotidown.app/action/track";
const SITEKEY    = "6LcXkaUqAAAAAGvO0z9Mg54lpG22HE4gkl3XYFTK";
const CO         = Buffer.from("https://spotidown.app:443").toString("base64")
                     .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const BASE_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  "Origin":     "https://spotidown.app",
  "Referer":    "https://spotidown.app/en1",
};

// ── reCAPTCHA version cache ────────────────────────────────────────────────
let cachedRcVersion    = null;
let rcVersionFetchedAt = 0;
const RC_VERSION_TTL   = 60 * 60 * 1000;

async function getRcVersion() {
  if (cachedRcVersion && Date.now() - rcVersionFetchedAt < RC_VERSION_TTL) {
    return cachedRcVersion;
  }
  const r = await axios.get(`https://www.google.com/recaptcha/api.js?render=${SITEKEY}`, {
    headers: { "User-Agent": BASE_HEADERS["User-Agent"] },
    timeout: 10000,
  });
  const v = r.data.match(/releases\/([^\/]+)/)?.[1];
  if (!v) throw new Error("Could not determine reCAPTCHA version");
  cachedRcVersion    = v;
  rcVersionFetchedAt = Date.now();
  return v;
}

// ── Free reCAPTCHA v3 token ────────────────────────────────────────────────
async function solveRecaptchaV3() {
  const v = await getRcVersion();

  const anchor = await axios.get(
    `https://www.google.com/recaptcha/api2/anchor?ar=1&k=${SITEKEY}&co=${CO}&hl=en&v=${v}&size=invisible&cb=xyz`,
    { headers: { "User-Agent": BASE_HEADERS["User-Agent"] }, timeout: 10000 }
  );
  const cToken = anchor.data.match(/id="recaptcha-token" value="([^"]+)"/)?.[1];
  if (!cToken) throw new Error("reCAPTCHA anchor: no C token in response");

  const reload = await axios.post(
    `https://www.google.com/recaptcha/api2/reload?k=${SITEKEY}`,
    new URLSearchParams({ v, reason: "q", c: cToken, k: SITEKEY, co: CO, hl: "en", size: "invisible", action: "submit" }).toString(),
    {
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent":   BASE_HEADERS["User-Agent"],
        "Referer":      "https://www.google.com/recaptcha/api2/anchor",
      },
      timeout: 10000,
    }
  );

  const token = reload.data.match(/"rresp","([^"]+)"/)?.[1];
  if (!token) throw new Error("reCAPTCHA reload: no token in response");
  return token;
}

// ── Page session (cookie + CSRF) ───────────────────────────────────────────
async function fetchSession() {
  const r = await axios.get(SITE_URL, {
    headers: { "User-Agent": BASE_HEADERS["User-Agent"] },
    timeout: 15000,
  });
  const cookies   = (r.headers["set-cookie"] || []).map((c) => c.split(";")[0]).join("; ");
  const csrfMatch = r.data.match(/name="([^"]+)"\s+type="hidden"\s+value="([^"]+)"/);
  if (!csrfMatch) throw new Error("spotidown.app: could not find CSRF token");
  return { cookies, csrfName: csrfMatch[1], csrfValue: csrfMatch[2] };
}

// ── Shared POST headers ────────────────────────────────────────────────────
function postHeaders(cookies) {
  return {
    ...BASE_HEADERS,
    "Content-Type":     "application/x-www-form-urlencoded",
    "X-Requested-With": "XMLHttpRequest",
    "Cookie":           cookies,
  };
}

// ── POST to /action ────────────────────────────────────────────────────────
async function postAction(query, rcToken, csrfName, csrfValue, cookies) {
  const r = await axios.post(
    ACTION_URL,
    new URLSearchParams({ url: query, "g-recaptcha-response": rcToken, [csrfName]: csrfValue }).toString(),
    { headers: postHeaders(cookies), timeout: 30000 }
  );
  if (r.data?.error) {
    throw new Error(`spotidown /action: ${r.data.message || JSON.stringify(r.data)}`);
  }
  return r.data?.data || "";
}

// ── Parse all track results from /action HTML ──────────────────────────────
// Each result has a form with hidden fields: data (base64 JSON), base, token
function parseActionResults(html) {
  const results = [];
  // Find every form[name=submitspurl] block
  const formRe = /<form[^>]+name="submitspurl"[^>]*>([\s\S]*?)<\/form>/gi;
  let fm;
  while ((fm = formRe.exec(html)) !== null) {
    const formHtml = fm[1];
    const fields   = extractInputFields(formHtml);
    if (!fields.data) continue;

    let meta = {};
    try { meta = JSON.parse(Buffer.from(fields.data, "base64").toString("utf8")); } catch (_) {}

    results.push({
      fields,
      meta: {
        title:      meta.name     || "",
        artist:     meta.artist   || "",
        album:      meta.album    || "",
        cover:      meta.cover    || null,
        duration:   meta.duration || null,
        spotifyUrl: meta.tid ? `https://open.spotify.com/track/${meta.tid}` : null,
        trackId:    meta.tid      || null,
      },
    });
  }
  return results;
}

// ── Extract <input> fields (handles both quote styles) ────────────────────
function extractInputFields(html) {
  const fields = {};
  const re     = /<input([^>]+)>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const attrs = m[1];
    const name  = attrs.match(/name=['"]([^'"]+)['"]/)?.[1];
    const value = attrs.match(/value='([^']*)'/)?.[1]
               ?? attrs.match(/value="([^"]*)"/)?.[1]
               ?? "";
    if (name) fields[name] = value;
  }
  return fields;
}

// ── Extract MP3 download link from /action/track HTML ─────────────────────
function extractDownloadUrl(html) {
  const m = html.match(/href="(https:\/\/rapid\.spotidown\.app\/v2\?token=[^"]+)"/);
  return m?.[1] || null;
}

// ── GET /action/track download link for a set of hidden form fields ────────
async function fetchDownloadUrl(fields, cookies) {
  const r = await axios.post(
    TRACK_URL,
    new URLSearchParams(fields).toString(),
    { headers: postHeaders(cookies), timeout: 30000 }
  );
  if (r.data?.error) {
    throw new Error(`spotidown /action/track: ${r.data.message || JSON.stringify(r.data)}`);
  }
  const html = r.data?.data || "";
  const url  = extractDownloadUrl(html);
  if (!url) throw new Error("spotidown: no MP3 download URL in /action/track response");
  return url;
}

// ── Detect whether input is a Spotify URL/ID or a plain text query ─────────
function isSpotifyInput(input) {
  return /spotify\.com\/track\//i.test(input) || /^[a-zA-Z0-9]{22}$/.test(input.trim());
}

// ── Public: download ──────────────────────────────────────────────────────
// Accepts: Spotify track URL, Spotify track ID, OR a plain song name/query
async function downloadSpotifyV2(input) {
  if (!input) throw new Error("Spotify track URL, ID, or song name is required");

  // Normalise Spotify URLs to full URL form
  let query = input;
  if (/^[a-zA-Z0-9]{22}$/.test(input.trim())) {
    query = `https://open.spotify.com/track/${input.trim()}`;
  }

  const [session, rcToken] = await Promise.all([fetchSession(), solveRecaptchaV3()]);
  const { cookies, csrfName, csrfValue } = session;

  const actionHtml = await postAction(query, rcToken, csrfName, csrfValue, cookies);
  const results    = parseActionResults(actionHtml);

  if (results.length === 0) {
    throw new Error("spotidown: no results found for the given query");
  }

  // Use the first result
  const { fields, meta } = results[0];
  const downloadUrl = await fetchDownloadUrl(fields, cookies);

  return {
    url:      downloadUrl,
    metadata: meta,
  };
}

// ── Public: search ────────────────────────────────────────────────────────
// Sends the query to spotidown.app and returns all matching tracks
async function searchSpotifyV2(query) {
  if (!query) throw new Error("Search query is required");

  const [session, rcToken] = await Promise.all([fetchSession(), solveRecaptchaV3()]);
  const { cookies, csrfName, csrfValue } = session;

  const actionHtml = await postAction(query, rcToken, csrfName, csrfValue, cookies);
  const results    = parseActionResults(actionHtml);

  const tracks = results.map((r) => r.meta);
  return { query, count: tracks.length, tracks };
}

module.exports = { searchSpotifyV2, downloadSpotifyV2 };
