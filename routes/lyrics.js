const express = require("express");
const router = express.Router();
const { handleLyricsSearch } = require("../controllers/lyricsController");

router.get("/lyrics", handleLyricsSearch);

module.exports = router;
