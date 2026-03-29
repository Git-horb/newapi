const express = require("express");
const router = express.Router();
const googleImageController = require("../controllers/googleImageController");

router.get("/search", googleImageController.search);

module.exports = router;
