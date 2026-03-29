const express = require("express");
const router = express.Router();
const { handleYouTubeV2MP4, handleYouTubeV2MP3 } = require("../controllers/youtubeV2Controller");

router.get("/mp4", handleYouTubeV2MP4);
router.get("/mp3", handleYouTubeV2MP3);

module.exports = router;
