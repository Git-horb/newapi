const express = require("express");
const router = express.Router();
const { handleYouTubeMP4, handleYouTubeMP3 } = require("../controllers/youtubeController");

router.get("/mp4", handleYouTubeMP4);
router.get("/mp3", handleYouTubeMP3);

module.exports = router;
