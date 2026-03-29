const axios = require("axios");
const crypto = require("crypto");
const { v4: uuidv4 } = require("uuid");

const BASE_URL = "https://gw.aoscdn.com/app/picwish";
const PRODUCT_ID = 482;
const API_VERSION = "v2";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

function generateToken() {
  const rand = Math.floor(10000000 + Math.random() * 90000000);
  const uid = uuidv4().replace(/-/g, "");
  return `${API_VERSION},${rand},${PRODUCT_ID},${uid}`;
}

function makeSignature(accessKeySecret, verb, contentType, date, canonHeaders, canonResource) {
  const stringToSign = [verb, "", contentType, date, canonHeaders, canonResource].join("\n");
  const hmacResult = crypto.createHmac("sha1", accessKeySecret).update(stringToSign).digest("base64");
  return hmacResult;
}

function buildOssHeaders(mimetype, oss) {
  const cred = oss.data.credential;
  const accessKeyId = cred.access_key_id;
  const accessKeySecret = cred.access_key_secret;
  const securityToken = cred.security_token;
  const accelerate = oss.data.accelerate;
  const bucket = oss.data.bucket;
  const objectKey = Object.values(oss.data.objects)[0];

  const now = new Date();
  const dateStr = now.toUTCString();

  const callbackJson = JSON.stringify({
    callbackUrl: oss.data.callback.url,
    callbackBody: oss.data.callback.body,
    callbackBodyType: oss.data.callback.type,
  });
  const callbackB64 = Buffer.from(callbackJson).toString("base64");

  const headers = {
    "X-Oss-Date": dateStr,
    "X-Oss-Security-Token": securityToken,
    "Content-Type": mimetype,
    "X-Oss-Callback": callbackB64,
  };

  const ossHeaderKeys = Object.keys(headers)
    .filter((k) => k.toLowerCase().startsWith("x-oss-"))
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));

  const canonHeaders = ossHeaderKeys.map((k) => `${k.toLowerCase()}:${headers[k]}`).join("\n");
  const canonResource = `/${bucket}/${objectKey}`;

  const sig = makeSignature(accessKeySecret, "PUT", mimetype, dateStr, canonHeaders, canonResource);
  headers["Authorization"] = `OSS ${accessKeyId}:${sig}`;

  const url = `https://${bucket}.${accelerate}/${objectKey}`;
  return { url, headers };
}

async function apiRequest(method, url, token, data = null, params = {}, retries = 3) {
  const config = {
    method,
    url,
    headers: {
      Authorization: `Bearer ${token}`,
      "User-Agent": UA,
      "Content-Type": "application/json",
    },
    params: { product_id: PRODUCT_ID, language: "en", ...params },
    timeout: 30000,
    validateStatus: () => true,
  };
  if (data) config.data = data;

  for (let attempt = 0; attempt < retries; attempt++) {
    const response = await axios(config);
    const resData = response.data;

    if (response.status === 429 || (resData.status && resData.status === 429)) {
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      continue;
    }

    if (response.status >= 400) {
      throw new Error(`PicWish API error: HTTP ${response.status} - ${resData?.message || response.statusText}`);
    }

    if (resData.status && resData.status !== 0 && resData.status !== 200) {
      throw new Error(`PicWish API error: ${resData.message || resData.status}`);
    }
    return resData;
  }
  throw new Error("PicWish API: Too many retries (429 rate limited)");
}

async function uploadImage(token, imageBuffer, filename, mimetype) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const ossAuth = await apiRequest("POST", `${BASE_URL}/authorizations/oss`, token, {
      filenames: [filename],
    });

    const { url, headers } = buildOssHeaders(mimetype, ossAuth);

    const response = await axios.put(url, imageBuffer, {
      headers,
      timeout: 60000,
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
      validateStatus: () => true,
    });

    if (response.status === 429) {
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      continue;
    }

    if (response.status >= 400) {
      throw new Error(`OSS upload failed: HTTP ${response.status}`);
    }

    return response.data.data.resource_id;
  }
  throw new Error("OSS upload: Too many retries (429 rate limited)");
}

async function pollTask(token, taskPath, taskId, interval = 1000, maxAttempts = 30) {
  for (let i = 0; i < maxAttempts; i++) {
    const result = await apiRequest("GET", `${BASE_URL}${taskPath}/${taskId}`, token);
    const d = result.data || {};
    if (d.image || d.progress === 100) return result;
    await new Promise((r) => setTimeout(r, interval));
  }
  throw new Error("Task timed out");
}

async function fetchImageFromUrl(imageUrl) {
  const response = await axios.get(imageUrl, {
    responseType: "arraybuffer",
    timeout: 15000,
    maxRedirects: 5,
    headers: {
      "User-Agent": UA,
      Accept: "image/*,*/*",
    },
  });
  const buf = Buffer.from(response.data);
  const contentType = response.headers["content-type"] || "image/jpeg";
  let ext = "jpg";
  if (contentType.includes("png")) ext = "png";
  else if (contentType.includes("webp")) ext = "webp";
  return { buffer: buf, mimetype: contentType, ext, filename: `image.${ext}` };
}

async function removeBackground(imageUrl) {
  if (!imageUrl) throw new Error("Image URL is required.");

  const token = generateToken();
  const { buffer, mimetype, filename } = await fetchImageFromUrl(imageUrl);
  const resourceId = await uploadImage(token, buffer, filename, mimetype);

  const taskPath = "/tasks/login/segmentation";
  const taskData = await apiRequest("POST", `${BASE_URL}${taskPath}`, token, {
    source_resource_id: resourceId,
    output_type: 1,
    website: "en",
  });

  const taskId = taskData.data.task_id;
  await pollTask(token, taskPath, taskId);

  const imageUrlPath = "/tasks/login/image-url/segmentation";
  const imageResult = await apiRequest("GET", `${BASE_URL}${imageUrlPath}/${taskId}`, token, null, {
    pic_quality: "free",
  });

  return {
    type: "background_removal",
    image: imageResult.data?.image || null,
    original: imageUrl,
  };
}

async function enhanceImage(imageUrl, enhanceFace = true) {
  if (!imageUrl) throw new Error("Image URL is required.");

  const token = generateToken();
  const { buffer, mimetype, filename } = await fetchImageFromUrl(imageUrl);
  const resourceId = await uploadImage(token, buffer, filename, mimetype);

  const taskPath = "/tasks/login/scale";
  const taskData = await apiRequest("POST", `${BASE_URL}${taskPath}`, token, {
    source_resource_id: resourceId,
    type: enhanceFace ? 2 : 1,
    website: "en",
  });

  const taskId = taskData.data.task_id;
  await pollTask(token, taskPath, taskId);

  const imageUrlPath = "/tasks/login/image-url/scale";
  const imageResult = await apiRequest("GET", `${BASE_URL}${imageUrlPath}/${taskId}`, token, null, {
    pic_quality: "free",
  });

  return {
    type: "enhancement",
    image: imageResult.data?.image || null,
    original: imageUrl,
    enhance_face: enhanceFace,
  };
}

module.exports = { removeBackground, enhanceImage };
