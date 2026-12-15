const Product = require('../models/Product');

exports.getAllProducts = async (req, res) => {
  const filter = {};
  if (req.query.category) filter.category = req.query.category;
  if (req.query.q) {
    const search = new RegExp(String(req.query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: search }, { description: search }, { category: search }];
  }
  const products = await Product.find(filter)
    .populate('creator', 'username role avatarUrl')
    .sort({ createdAt: -1 })
    .limit(50);
  res.json({ status: 'success', data: products });
};

exports.createProduct = async (req, res) => {
  if (req.user.role !== 'creator') {
    return res.status(403).json({ status: 'fail', error: 'Creator accounts are required to list products' });
  }
  const product = await Product.create({
    title: req.body.title,
    description: req.body.description,
    price: req.body.price,
    category: req.body.category,
    imageUrl: req.body.imageUrl,
    creator: req.user._id
  });
  await product.populate('creator', 'username role avatarUrl');
  res.status(201).json({ status: 'success', data: product });
};

exports.updateProduct = async (req, res) => {
  const product = await Product.findOneAndUpdate(
    { _id: req.params.id, creator: req.user._id },
    {
      title: req.body.title,
      description: req.body.description,
      price: req.body.price,
      category: req.body.category,
      imageUrl: req.body.imageUrl
    },
    { new: true, runValidators: true }
  ).populate('creator', 'username role avatarUrl');
  if (!product) return res.status(404).json({ status: 'fail', error: 'Product not found' });
  res.json({ status: 'success', data: product });
};

exports.deleteProduct = async (req, res) => {
  const product = await Product.findOneAndDelete({ _id: req.params.id, creator: req.user._id });
  if (!product) return res.status(404).json({ status: 'fail', error: 'Product not found' });
  res.status(204).end();
};
