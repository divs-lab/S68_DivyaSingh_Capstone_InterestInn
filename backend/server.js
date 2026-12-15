const dotenv = require('dotenv');

dotenv.config();

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const passport = require('passport');

const { isGoogleConfigured } = require('./src/utils/passport');
const { configured: cloudinaryConfigured } = require('./src/utils/cloudinary');
const { connectDatabase } = require('./src/utils/database');

const authRoutes = require('./src/routes/authRoutes');
const uploadRoutes = require('./src/routes/uploadRoutes');
const noteRoutes = require('./src/routes/noteRoutes');
const storyRoutes = require('./src/routes/storyRoutes');
const discussionRoutes = require('./src/routes/discussionRoutes');
const productRoutes = require('./src/routes/productRoutes');
const circleRoutes = require('./src/routes/circleRoutes');
const challengeRoutes = require('./src/routes/challengeRoutes');

const app = express();
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origin is not allowed by CORS'));
  },
  allowedHeaders: ['Content-Type', 'Authorization'],
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
}));
app.use(express.json({ limit: '1mb' }));
app.use(passport.initialize());

if (process.env.VERCEL) {
  app.use(async (req, res, next) => {
    try {
      await connectDatabase();
      next();
    } catch (error) {
      next(error);
    }
  });
}

app.get('/api/health', (req, res) => {
  res.json({
    status: 'success',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    features: {
      googleAuth: isGoogleConfigured(),
      imageUploads: cloudinaryConfigured
    }
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/notes', noteRoutes);
app.use('/api/stories', storyRoutes);
app.use('/api/discussions', discussionRoutes);
app.use('/api/products', productRoutes);
app.use('/api/circles', circleRoutes);
app.use('/api/challenges', challengeRoutes);

app.use((req, res) => {
  res.status(404).json({ status: 'fail', error: 'Route not found' });
});

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err.name === 'ValidationError' || err.name === 'CastError' || err.name === 'MulterError') {
    return res.status(400).json({ status: 'fail', error: err.message });
  }

  if (err.code === 11000) {
    return res.status(409).json({ status: 'fail', error: 'That account detail is already in use' });
  }

  console.error(err);
  res.status(err.status || 500).json({
    status: 'error',
    error: err.status ? err.message : 'Something went wrong'
  });
});

async function startServer() {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is required to start the API');
  }
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required to start the API');
  }

  await connectDatabase();

  const port = process.env.PORT || 5000;
  return app.listen(port, () => {
    console.log(`InterestInn API listening on port ${port}`);
  });
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error(`Unable to start InterestInn API: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = app;
module.exports.app = app;
module.exports.startServer = startServer;
