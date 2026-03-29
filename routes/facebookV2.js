const express = require("express");
const router = express.Router();
const { handleFacebookDownloadV2 } = require("../controllers/facebookControllerV2");

router.get("/download", handleFacebookDownloadV2);

module.exports = router;
