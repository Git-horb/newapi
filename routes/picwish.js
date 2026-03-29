const express = require("express");
const router = express.Router();
const { handleRemoveBackground, handleEnhanceImage } = require("../controllers/picwishController");

router.get("/removebg", handleRemoveBackground);
router.get("/enhance", handleEnhanceImage);

module.exports = router;
