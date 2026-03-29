const express = require("express");
const router = express.Router();
const { handleTiktokV2Download, handleTiktokV2Search } = require("../controllers/tiktokV2Controller");

router.get("/download", handleTiktokV2Download);
router.get("/search", handleTiktokV2Search);

module.exports = router;
