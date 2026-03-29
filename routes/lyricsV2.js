const express = require("express");
const router = express.Router();
const { handleLyricsV2Search } = require("../controllers/lyricsV2Controller");

router.get("/lyrics", handleLyricsV2Search);

module.exports = router;
