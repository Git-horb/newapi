const express = require("express");
const router = express.Router();
const { handleYtmp3, handleYtmp4 } = require("../controllers/ytmp3Controller");

router.get("/mp3", handleYtmp3);
router.get("/mp4", handleYtmp4);

module.exports = router;
