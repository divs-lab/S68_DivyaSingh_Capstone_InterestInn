const InterestCircle = require('../models/InterestCircle');

const circlePopulation = [
  { path: 'createdBy', select: 'username avatarUrl' },
  { path: 'posts.author', select: 'username avatarUrl' }
];

function circleResponse(circle, userId) {
  const memberIds = circle.members.map((member) => String(member._id || member));
  const ownerId = String(circle.createdBy._id || circle.createdBy);
  return {
    id: circle._id,
    name: circle.name,
    description: circle.description,
    category: circle.category,
    createdBy: circle.createdBy,
    createdAt: circle.createdAt,
    updatedAt: circle.updatedAt,
    memberCount: circle.members.length,
    isMember: Boolean(userId && memberIds.includes(String(userId))),
    isCreator: Boolean(userId && ownerId === String(userId)),
    posts: circle.posts || []
  };
}

exports.getCircles = async (req, res) => {
  const filter = {};
  if (req.query.q) {
    const query = String(req.query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const search = new RegExp(query, 'i');
    filter.$or = [{ name: search }, { description: search }, { category: search }];
  }
  const circles = await InterestCircle.find(filter)
    .select('-posts')
    .populate('createdBy', 'username avatarUrl')
    .sort({ createdAt: -1 })
    .limit(60);
  res.json({
    status: 'success',
    data: circles.map((circle) => circleResponse(circle, req.user?._id))
  });
};

exports.createCircle = async (req, res) => {
  const circle = await InterestCircle.create({
    name: req.body.name,
    description: req.body.description,
    category: req.body.category,
    createdBy: req.user._id,
    members: [req.user._id]
  });
  await circle.populate(circlePopulation);
  res.status(201).json({ status: 'success', data: circleResponse(circle, req.user._id) });
};

exports.getCircle = async (req, res) => {
  const circle = await InterestCircle.findById(req.params.id).populate(circlePopulation);
  if (!circle) return res.status(404).json({ status: 'fail', error: 'Circle not found' });
  res.json({ status: 'success', data: circleResponse(circle, req.user?._id) });
};

exports.joinCircle = async (req, res) => {
  const circle = await InterestCircle.findByIdAndUpdate(
    req.params.id,
    { $addToSet: { members: req.user._id } },
    { new: true }
  ).populate(circlePopulation);
  if (!circle) return res.status(404).json({ status: 'fail', error: 'Circle not found' });
  res.json({ status: 'success', data: circleResponse(circle, req.user._id) });
};

exports.leaveCircle = async (req, res) => {
  const circle = await InterestCircle.findById(req.params.id);
  if (!circle) return res.status(404).json({ status: 'fail', error: 'Circle not found' });
  if (circle.createdBy.equals(req.user._id)) {
    return res.status(400).json({ status: 'fail', error: 'Circle hosts cannot leave their own circle' });
  }
  circle.members.pull(req.user._id);
  await circle.save();
  await circle.populate(circlePopulation);
  res.json({ status: 'success', data: circleResponse(circle, req.user._id) });
};

exports.addCirclePost = async (req, res) => {
  const content = String(req.body.content || '').trim();
  if (!content) return res.status(400).json({ status: 'fail', error: 'Post content is required' });

  const circle = await InterestCircle.findById(req.params.id);
  if (!circle) return res.status(404).json({ status: 'fail', error: 'Circle not found' });
  if (!circle.members.some((member) => member.equals(req.user._id))) {
    return res.status(403).json({ status: 'fail', error: 'Join this circle before posting' });
  }
  circle.posts.push({ content, author: req.user._id });
  await circle.save();
  await circle.populate(circlePopulation);
  res.status(201).json({ status: 'success', data: circleResponse(circle, req.user._id) });
};

exports.deleteCircle = async (req, res) => {
  const circle = await InterestCircle.findById(req.params.id);
  if (!circle) return res.status(404).json({ status: 'fail', error: 'Circle not found' });
  if (!circle.createdBy.equals(req.user._id)) {
    return res.status(403).json({ status: 'fail', error: 'Only the circle host can delete it' });
  }
  await circle.deleteOne();
  res.status(204).end();
};
