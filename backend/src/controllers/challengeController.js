const MonthlyChallenge = require('../models/MonthlyChallenge');

const monthlyPrompts = [
  'Make a small thing inspired by someone or somewhere you care about.',
  'Try a new technique and share what surprised you about it.',
  'Create something using only materials you already have.',
  'Revisit an old idea and give it one fresh, playful twist.',
  'Make something that brings a little colour into an ordinary day.',
  'Share a work in progress, including the part you are still figuring out.',
  'Create something useful for a person, place, or routine you love.',
  'Take inspiration from nature and translate it into your craft.',
  'Learn one tiny skill and show what you made while practising.',
  'Make a handmade gift or note for someone in your community.',
  'Combine two interests or materials you have never tried together.',
  'Celebrate a small creative win by making something just for fun.'
];

async function getCurrentChallenge() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const monthIndex = now.getUTCMonth();
  const month = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  let challenge = await MonthlyChallenge.findOne({ month });

  if (!challenge) {
    try {
      challenge = await MonthlyChallenge.create({
        month,
        title: 'The little things challenge',
        prompt: monthlyPrompts[monthIndex],
        startsAt: new Date(Date.UTC(year, monthIndex, 1)),
        endsAt: new Date(Date.UTC(year, monthIndex + 1, 1))
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
      challenge = await MonthlyChallenge.findOne({ month });
    }
  }

  return challenge;
}

async function populatedChallenge() {
  const challenge = await getCurrentChallenge();
  await challenge.populate([
    { path: 'participants', select: 'username avatarUrl' },
    { path: 'updates.author', select: 'username avatarUrl' }
  ]);
  return challenge;
}

function challengeResponse(challenge, userId) {
  const participantIds = challenge.participants.map((participant) => String(participant._id || participant));
  return {
    id: challenge._id,
    month: challenge.month,
    title: challenge.title,
    prompt: challenge.prompt,
    startsAt: challenge.startsAt,
    endsAt: challenge.endsAt,
    participantCount: challenge.participants.length,
    hasJoined: Boolean(userId && participantIds.includes(String(userId))),
    participants: challenge.participants,
    updates: challenge.updates
  };
}

exports.getCurrentChallenge = async (req, res) => {
  const challenge = await populatedChallenge();
  res.json({
    status: 'success',
    data: challengeResponse(challenge, req.user?._id)
  });
};

exports.joinChallenge = async (req, res) => {
  const challenge = await getCurrentChallenge();
  challenge.participants.addToSet(req.user._id);
  await challenge.save();
  const populated = await populatedChallenge();
  res.json({ status: 'success', data: challengeResponse(populated, req.user._id) });
};

exports.addProgress = async (req, res) => {
  const content = String(req.body.content || '').trim();
  if (!content) return res.status(400).json({ status: 'fail', error: 'Progress update is required' });

  const challenge = await getCurrentChallenge();
  challenge.participants.addToSet(req.user._id);
  challenge.updates.push({ content, author: req.user._id });
  await challenge.save();
  const populated = await populatedChallenge();
  res.status(201).json({ status: 'success', data: challengeResponse(populated, req.user._id) });
};
