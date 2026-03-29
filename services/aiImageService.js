const axios = require("axios");
const fs = require("fs");
const path = require("path");
const FormData = require("form-data");
const { promisify } = require("util");
const stream = require("stream");
const pipelineAsync = promisify(stream.pipeline);

const TEMP_DIR = require("os").tmpdir();

function genSerial() {
  let s = "";
  for (let i = 0; i < 32; i++) s += Math.floor(Math.random() * 16).toString(16);
  return s;
}

async function downloadToTemp(imageUrl) {
  const filename = `temp_${Date.now()}_${Math.random().toString(36).substring(2, 9)}.jpg`;
  const tempPath = path.join(TEMP_DIR, filename);
  const writer = fs.createWriteStream(tempPath);
  const response = await axios.get(imageUrl, {
    responseType: "stream",
    timeout: 30000,
    headers: { "User-Agent": "Mozilla/5.0" },
  });
  await pipelineAsync(response.data, writer);
  return tempPath;
}

function scheduleCleanup(filePath) {
  setTimeout(() => {
    try { if (fs.existsSync(filePath)) fs.unlinkSync(filePath); } catch (_) {}
  }, 10 * 60 * 1000);
}

async function uploadToImgUpscaler(filename) {
  const form = new FormData();
  form.append("file_name", filename);
  const res = await axios.post(
    "https://api.imgupscaler.ai/api/common/upload/upload-image",
    form,
    {
      headers: {
        ...form.getHeaders(),
        origin: "https://imgupscaler.ai",
        referer: "https://imgupscaler.ai/",
      },
      timeout: 30000,
    }
  );
  if (!res.data?.result?.url || !res.data?.result?.object_name) {
    throw new Error("Failed to get upload URL.");
  }
  return res.data.result;
}

async function uploadToOss(putUrl, filePath) {
  const file = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const type = ext === ".png" ? "image/png" : "image/jpeg";
  await axios.put(putUrl, file, {
    headers: { "Content-Type": type, "Content-Length": file.length },
    maxBodyLength: Infinity,
    timeout: 60000,
  });
}

async function createEditJob(imageUrl, prompt) {
  const form = new FormData();
  form.append("model_name", "magiceraser_v4");
  form.append("original_image_url", imageUrl);
  form.append("prompt", prompt);
  form.append("ratio", "match_input_image");
  form.append("output_format", "jpg");
  const res = await axios.post(
    "https://api.magiceraser.org/api/magiceraser/v2/image-editor/create-job",
    form,
    {
      headers: {
        ...form.getHeaders(),
        "product-code": "magiceraser",
        "product-serial": genSerial(),
        origin: "https://imgupscaler.ai",
        referer: "https://imgupscaler.ai/",
      },
      timeout: 30000,
      validateStatus: () => true,
    }
  );
  if (!res.data?.result?.job_id) {
    const msg = res.data?.message;
    throw new Error(typeof msg === "string" ? msg : (msg ? JSON.stringify(msg) : "Failed to create edit job."));
  }
  return res.data.result.job_id;
}

async function checkJob(jobId) {
  const res = await axios.get(
    `https://api.magiceraser.org/api/magiceraser/v1/ai-remove/get-job/${jobId}`,
    {
      headers: {
        origin: "https://imgupscaler.ai",
        referer: "https://imgupscaler.ai/",
      },
      timeout: 15000,
    }
  );
  return res.data;
}

async function editImage(imageUrl, prompt) {
  if (!imageUrl) throw new Error("Image URL is required.");
  if (!prompt) throw new Error("Prompt is required.");

  const tempPath = await downloadToTemp(imageUrl);

  try {
    const filename = path.basename(tempPath);
    const uploadResult = await uploadToImgUpscaler(filename);
    await uploadToOss(uploadResult.url, tempPath);

    const cdnUrl = "https://cdn.imgupscaler.ai/" + uploadResult.object_name;
    const jobId = await createEditJob(cdnUrl, prompt);

    const maxTries = 25;
    const interval = 3000;
    let result;
    let tries = 0;

    do {
      await new Promise((r) => setTimeout(r, interval));
      tries++;
      result = await checkJob(jobId);
    } while (tries < maxTries && result.code === 300006);

    if (result.code !== 100000 || !result.result?.output_url?.[0]) {
      throw new Error("Image editing job failed or timed out.");
    }

    scheduleCleanup(tempPath);

    return {
      type: "image_edit",
      model: "magiceraser_v4",
      prompt,
      original: imageUrl,
      image: result.result.output_url[0],
    };
  } catch (err) {
    scheduleCleanup(tempPath);
    throw err;
  }
}

module.exports = { editImage };
