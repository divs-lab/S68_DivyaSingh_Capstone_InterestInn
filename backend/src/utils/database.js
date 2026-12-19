const mongoose = require('mongoose');

let connectionPromise;

function connectDatabase() {
  if (!process.env.MONGO_URI) {
    return Promise.reject(new Error('MONGO_URI is required to connect to MongoDB'));
  }
  if (mongoose.connection.readyState === 1) {
    return Promise.resolve(mongoose.connection);
  }
  if (!connectionPromise) {
    connectionPromise = mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 8000,
      bufferCommands: false
    }).catch((error) => {
      connectionPromise = undefined;
      throw error;
    });
  }
  return connectionPromise;
}

module.exports = { connectDatabase };
