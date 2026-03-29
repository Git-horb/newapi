const express = require('express');
const router = express.Router();
const { handleNewMp4, handleNewMp3 } = require('../controllers/ssyoutubeController');

router.get('/mp4', handleNewMp4);
router.get('/mp3', handleNewMp3);

module.exports = router;
