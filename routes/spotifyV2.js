const express = require("express");
const router = express.Router();
const { handleSpotifyV2Search, handleSpotifyV2Download } = require("../controllers/spotifyV2Controller");

router.get("/search", handleSpotifyV2Search);
router.get("/download", handleSpotifyV2Download);

module.exports = router;
