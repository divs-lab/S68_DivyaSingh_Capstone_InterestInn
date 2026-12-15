const Discussion = require('../models/Discussion');

const discussionPopulation = [
  { path: 'author', select: 'username role avatarUrl' },
  { path: 'comments.author', select: 'username avatarUrl' }
];

exports.getAllDiscussions = async (req, res) => {
  const filter = {};
  if (req.query.category) filter.category = req.query.category;
  if (req.query.q) {
    const search = new RegExp(String(req.query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: search }, { content: search }, { category: search }];
  }
  const discussions = await Discussion.find(filter)
    .populate(discussionPopulation)
    .sort({ updatedAt: -1 })
    .limit(50);
  res.json({ status: 'success', data: discussions });
};

exports.createDiscussion = async (req, res) => {
  const discussion = await Discussion.create({
    title: req.body.title,
    content: req.body.content,
    category: req.body.category,
    author: req.user._id
  });
  await discussion.populate(discussionPopulation);
  res.status(201).json({ status: 'success', data: discussion });
};

exports.getDiscussion = async (req, res) => {
  const discussion = await Discussion.findById(req.params.id).populate(discussionPopulation);
  if (!discussion) return res.status(404).json({ status: 'fail', error: 'Discussion not found' });
  res.json({ status: 'success', data: discussion });
};

exports.updateDiscussion = async (req, res) => {
  const discussion = await Discussion.findById(req.params.id);
  if (!discussion) return res.status(404).json({ status: 'fail', error: 'Discussion not found' });
  if (!discussion.author.equals(req.user._id)) {
    return res.status(403).json({ status: 'fail', error: 'You can only edit your own discussion' });
  }
  for (const field of ['title', 'content', 'category']) {
    if (req.body[field] !== undefined) discussion[field] = req.body[field];
  }
  await discussion.save();
  await discussion.populate(discussionPopulation);
  res.json({ status: 'success', data: discussion });
};

exports.addComment = async (req, res) => {
  const text = String(req.body.text || '').trim();
  if (!text) return res.status(400).json({ status: 'fail', error: 'Reply text is required' });

  const discussion = await Discussion.findById(req.params.id);
  if (!discussion) return res.status(404).json({ status: 'fail', error: 'Discussion not found' });

  const parentId = req.body.parentId || null;
  if (parentId && !discussion.comments.id(parentId)) {
    return res.status(400).json({ status: 'fail', error: 'Reply target does not exist' });
  }
  discussion.comments.push({ text, author: req.user._id, parentId });
  await discussion.save();
  await discussion.populate(discussionPopulation);
  res.status(201).json({ status: 'success', data: discussion });
};

exports.deleteDiscussion = async (req, res) => {
  const discussion = await Discussion.findById(req.params.id);
  if (!discussion) return res.status(404).json({ status: 'fail', error: 'Discussion not found' });
  if (!discussion.author.equals(req.user._id)) {
    return res.status(403).json({ status: 'fail', error: 'You can only remove your own discussion' });
  }
  await discussion.deleteOne();
  res.status(204).end();
};
