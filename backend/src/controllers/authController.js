const jwt = require('jsonwebtoken');
const User = require('../models/User');

function publicUser(user) {
  return {
    id: user._id,
    username: user.username,
    email: user.email,
    role: user.role,
    avatarUrl: user.avatarUrl || ''
  };
}

function createToken(user) {
  if (!process.env.JWT_SECRET) {
    const error = new Error('Authentication is not configured');
    error.status = 503;
    throw error;
  }
  return jwt.sign(
    { id: user._id },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function authResponse(user) {
  return { status: 'success', token: createToken(user), user: publicUser(user) };
}

exports.register = async (req, res) => {
  const { username, email, password, role } = req.body;
  if (!username || !email || !password) {
    return res.status(400).json({ status: 'fail', error: 'Username, email, and password are required' });
  }

  const user = await User.create({
    username,
    email,
    password,
    role: role === 'creator' ? 'creator' : 'member'
  });
  res.status(201).json(authResponse(user));
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ status: 'fail', error: 'Email and password are required' });
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
  if (!user || !user.password || !(await user.comparePassword(password))) {
    return res.status(401).json({ status: 'fail', error: 'Invalid email or password' });
  }
  res.json(authResponse(user));
};

exports.currentUser = (req, res) => {
  res.json({ status: 'success', user: publicUser(req.user) });
};

exports.authResponse = authResponse;
exports.publicUser = publicUser;
