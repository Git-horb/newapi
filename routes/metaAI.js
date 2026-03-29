const express = require("express");
const router = express.Router();
const chatbotController = require("../controllers/metaAIController");
const duckAIController = require("../controllers/duckAIController");
const perplexityController = require("../controllers/perplexityController");

router.get("/chatbot", chatbotController.chat);
router.get("/chatbot/clear", chatbotController.clearSession);

router.get("/duckai", duckAIController.chat);
router.get("/duckai/clear", duckAIController.clearSession);

router.get("/perplexity", perplexityController.chat);
router.get("/perplexity/clear", perplexityController.clearSession);

module.exports = router;
