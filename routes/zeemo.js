const express = require('express');
const router = express.Router();
const { getMp4, getMp3 } = require('../controllers/zeemoController');

router.get('/mp4', getMp4);
router.get('/mp3', getMp3);

module.exports = router;
