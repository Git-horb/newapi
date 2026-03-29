const express = require('express');
const router = express.Router();
const { handleSaveTubeMp3, handleSaveTubeMp4 } = require('../controllers/saveTubeController');

router.get('/mp3', handleSaveTubeMp3);
router.get('/mp4', handleSaveTubeMp4);

module.exports = router;
