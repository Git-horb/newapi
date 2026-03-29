const express = require("express");
const router = express.Router();
const shazamController = require("../controllers/shazamController");

router.get("/recognize", shazamController.recognize);
router.get("/search", shazamController.search);

module.exports = router;
