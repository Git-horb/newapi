const express = require("express");
const router = express.Router();
const { handleRednoteDownload } = require("../controllers/rednoteController");

router.get("/download", handleRednoteDownload);

module.exports = router;
