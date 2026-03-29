const express = require("express");
const router = express.Router();
const { handleFacebookDownload } = require("../controllers/facebookController");

router.get("/download", handleFacebookDownload);

module.exports = router;
