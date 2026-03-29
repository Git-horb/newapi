const express = require("express");
const router = express.Router();
const { search, play, video } = require("../controllers/ytSearchController");

router.get("/search", search);
router.get("/play", play);
router.get("/video", video);

module.exports = router;
