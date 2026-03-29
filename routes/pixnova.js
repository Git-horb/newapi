const express = require("express");
const router = express.Router();
const pixnovaController = require("../controllers/pixnovaController");

router.get("/faceswap", pixnovaController.faceSwap);
router.get("/videoswap", pixnovaController.videoFaceSwap);
router.get("/baby", pixnovaController.babyGenerator);

module.exports = router;
