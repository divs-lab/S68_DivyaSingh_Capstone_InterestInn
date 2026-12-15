const Story = require('../models/Story');

const storyPopulation = [
  { path: 'author', select: 'username role avatarUrl' },
  { path: 'comments.author', select: 'username avatarUrl' }
];

exports.getAllStories = async (req, res) => {
  const filter = {};
  if (req.query.category) filter.category = req.query.category;
  if (req.query.q) {
    const search = new RegExp(String(req.query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: search }, { content: search }, { category: search }];
  }
  const stories = await Story.find(filter).populate(storyPopulation).sort({ createdAt: -1 }).limit(50);
  res.json({ status: 'success', data: stories });
};

exports.createStory = async (req, res) => {
  const { title, content, category, imageUrl } = req.body;
  const story = await Story.create({
    title,
    content,
    category,
    imageUrl,
    author: req.user._id
  });
  await story.populate(storyPopulation);
  res.status(201).json({ status: 'success', data: story });
};

exports.getStory = async (req, res) => {
  const story = await Story.findById(req.params.id).populate(storyPopulation);
  if (!story) return res.status(404).json({ status: 'fail', error: 'Story not found' });
  res.json({ status: 'success', data: story });
};

exports.updateStory = async (req, res) => {
  const story = await Story.findById(req.params.id);
  if (!story) return res.status(404).json({ status: 'fail', error: 'Story not found' });
  if (!story.author.equals(req.user._id)) {
    return res.status(403).json({ status: 'fail', error: 'You can only edit your own story' });
  }
  for (const field of ['title', 'content', 'category', 'imageUrl']) {
    if (req.body[field] !== undefined) story[field] = req.body[field];
  }
  await story.save();
  await story.populate(storyPopulation);
  res.json({ status: 'success', data: story });
};

exports.toggleLike = async (req, res) => {
  const story = await Story.findById(req.params.id);
  if (!story) return res.status(404).json({ status: 'fail', error: 'Story not found' });

  const alreadyLiked = story.likes.some((id) => id.equals(req.user._id));
  const update = alreadyLiked
    ? { $pull: { likes: req.user._id } }
    : { $addToSet: { likes: req.user._id } };
  const updated = await Story.findByIdAndUpdate(story._id, update, { new: true })
    .populate(storyPopulation);
  res.json({ status: 'success', data: updated });
};

exports.addComment = async (req, res) => {
  const text = String(req.body.text || '').trim();
  if (!text) return res.status(400).json({ status: 'fail', error: 'Comment text is required' });

  const story = await Story.findByIdAndUpdate(
    req.params.id,
    { $push: { comments: { text, author: req.user._id } } },
    { new: true, runValidators: true }
  ).populate(storyPopulation);
  if (!story) return res.status(404).json({ status: 'fail', error: 'Story not found' });
  res.status(201).json({ status: 'success', data: story });
};

exports.deleteStory = async (req, res) => {
  const story = await Story.findById(req.params.id);
  if (!story) return res.status(404).json({ status: 'fail', error: 'Story not found' });
  if (!story.author.equals(req.user._id)) {
    return res.status(403).json({ status: 'fail', error: 'You can only remove your own story' });
  }
  await story.deleteOne();
  res.status(204).end();
};
