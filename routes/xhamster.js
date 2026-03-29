const express = require("express");
const router = express.Router();
const { handleXhamsterSearch, handleXhamsterDownload } = require("../controllers/xhamsterController");

router.get("/search", handleXhamsterSearch);
router.get("/download", handleXhamsterDownload);

module.exports = router;
