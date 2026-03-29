const express = require("express");
const router = express.Router();
const geminiController = require("../controllers/geminiController");

router.get("/chat", geminiController.chat);

module.exports = router;
