const mongoose = require('mongoose');

const monthlyChallengeSchema = new mongoose.Schema({
  month: { type: String, required: true, unique: true, match: /^\d{4}-\d{2}$/ },
  title: { type: String, required: true, trim: true },
  prompt: { type: String, required: true, trim: true },
  startsAt: { type: Date, required: true },
  endsAt: { type: Date, required: true },
  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  updates: [{
    content: { type: String, required: true, trim: true, maxlength: 1200 },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

module.exports = mongoose.model('MonthlyChallenge', monthlyChallengeSchema);
