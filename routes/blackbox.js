const express = require("express");
const router = express.Router();
const blackboxController = require("../controllers/blackboxController");

router.get("/chat", blackboxController.chat);
router.get("/clear", blackboxController.clearSession);

module.exports = router;
