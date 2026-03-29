const express = require('express');
const router = express.Router();
const { upscaleImage } = require('../controllers/upscaleController');

router.get('/image', upscaleImage);

module.exports = router;
