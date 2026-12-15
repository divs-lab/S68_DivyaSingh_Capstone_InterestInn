const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');

const isGoogleConfigured = () => Boolean(
  process.env.GOOGLE_CLIENT_ID
  && process.env.GOOGLE_CLIENT_SECRET
  && process.env.GOOGLE_CALLBACK_URL
);

if (isGoogleConfigured()) {
  passport.use('google', new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      const email = profile.emails && profile.emails[0] && profile.emails[0].value;
      if (!email) return done(new Error('Google did not provide an email address'));

      let user = await User.findOne({
        $or: [{ googleId: profile.id }, { email: email.toLowerCase() }]
      }).select('+googleId');

      if (user) {
        if (!user.googleId) {
          user.googleId = profile.id;
          await user.save();
        }
        return done(null, user);
      }

      const localPart = email.split('@')[0];
      const baseUsername = (profile.displayName || localPart)
        .trim()
        .replace(/\s+/g, '-')
        .slice(0, 24) || 'maker';
      let username = baseUsername;
      let suffix = 1;
      while (await User.exists({ username })) {
        username = `${baseUsername.slice(0, 24 - String(suffix).length)}${suffix}`;
        suffix += 1;
      }

      user = await User.create({
        username,
        email,
        googleId: profile.id,
        avatarUrl: profile.photos && profile.photos[0] ? profile.photos[0].value : ''
      });
      return done(null, user);
    } catch (error) {
      return done(error);
    }
  }));
}

module.exports = { isGoogleConfigured };
