const express = require("express");
const router = express.Router();
const { handleYtmp3V2, handleYtmp4V2 } = require("../controllers/ytmp3V2Controller");

router.get("/mp3", handleYtmp3V2);
router.get("/mp4", handleYtmp4V2);

module.exports = router;
