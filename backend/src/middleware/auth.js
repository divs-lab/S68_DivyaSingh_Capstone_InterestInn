const jwt = require('jsonwebtoken');
const User = require('../models/User');

exports.protect = async (req, res, next) => {
  const authorization = req.headers.authorization || '';
  const [scheme, token] = authorization.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ status: 'fail', error: 'Sign in to continue' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({ status: 'fail', error: 'Your session has expired. Please sign in again' });
  }

  const user = await User.findById(decoded.id);
  if (!user) {
    return res.status(401).json({ status: 'fail', error: 'Account no longer exists' });
  }
  req.user = user;
  next();
};

exports.optionalAuth = async (req, res, next) => {
  const authorization = req.headers.authorization || '';
  const [scheme, token] = authorization.split(' ');
  if (scheme !== 'Bearer' || !token) return next();

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return next();
  }

  const user = await User.findById(decoded.id);
  if (user) req.user = user;
  next();
};
