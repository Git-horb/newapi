const express = require("express");
const router = express.Router();
const { handleEdit } = require("../controllers/aiImageController");

router.get("/edit", handleEdit);

module.exports = router;
