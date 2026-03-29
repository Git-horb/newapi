const express = require("express");
const router = express.Router();
const { handleVimeoDownload } = require("../controllers/vimeoController");

router.get("/download", handleVimeoDownload);

module.exports = router;
