const express = require('express');
const { getCurrentChallenge, joinChallenge, addProgress } = require('../controllers/challengeController');
const { protect, optionalAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/current', optionalAuth, getCurrentChallenge);
router.post('/current/join', protect, joinChallenge);
router.post('/current/updates', protect, addProgress);

module.exports = router;
