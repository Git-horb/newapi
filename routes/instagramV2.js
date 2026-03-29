const express = require("express");
const router = express.Router();
const { handleInstagramV2Download } = require("../controllers/instagramV2Controller");

router.get("/download", handleInstagramV2Download);

module.exports = router;
