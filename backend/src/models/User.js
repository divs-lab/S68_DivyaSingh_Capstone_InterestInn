const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    unique: true,
    required: [true, 'Username is required'],
    trim: true,
    minlength: [3, 'Username must be at least 3 characters'],
    maxlength: [32, 'Username must be 32 characters or fewer']
  },
  email: {
    type: String,
    unique: true,
    required: [true, 'Email is required'],
    trim: true,
    lowercase: true,
    match: [/^\S+@\S+\.\S+$/, 'Please use a valid email address']
  },
  password: {
    type: String,
    select: false,
    required() {
      return !this.googleId;
    },
    minlength: [8, 'Password must be at least 8 characters']
  },
  role: {
    type: String,
    enum: ['member', 'creator'],
    default: 'member'
  },
  googleId: {
    type: String,
    select: false
  },
  avatarUrl: {
    type: String,
    default: ''
  }
}, { timestamps: true });

userSchema.pre('save', async function hashPassword() {
  if (this.isModified('password') && this.password) {
    this.password = await bcrypt.hash(this.password, 12);
  }
});

userSchema.methods.comparePassword = function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
