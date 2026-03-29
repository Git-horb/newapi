const express = require("express");
const router = express.Router();
const { handleYoutubeDownloadV3 } = require("../controllers/youtubeControllerV3");
const { handleYtMp3V3 } = require("../controllers/ytmp3ControllerV3");

router.get("/video", handleYoutubeDownloadV3);
router.get("/audio", handleYtMp3V3);

module.exports = router;
