const express = require('express');
const passport = require('passport');
const { protect } = require('../middleware/auth');
const { register, login, currentUser, authResponse } = require('../controllers/authController');
const { isGoogleConfigured } = require('../utils/passport');

const router = express.Router();
const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].replace(/\/$/, '');

router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, currentUser);

router.get('/google', (req, res, next) => {
  if (!isGoogleConfigured()) {
    return res.status(503).json({ status: 'fail', error: 'Google sign-in is not configured' });
  }
  return passport.authenticate('google', {
    scope: ['profile', 'email'],
    session: false
  })(req, res, next);
});

router.get('/google/callback', (req, res, next) => {
  if (!isGoogleConfigured()) {
    return res.status(503).json({ status: 'fail', error: 'Google sign-in is not configured' });
  }
  return passport.authenticate('google', { session: false }, (error, user) => {
    if (error || !user) {
      return res.redirect(`${clientUrl}/?authError=Google%20sign-in%20failed`);
    }
    const { token } = authResponse(user);
    return res.redirect(`${clientUrl}/#authToken=${encodeURIComponent(token)}`);
  })(req, res, next);
});

module.exports = router;
