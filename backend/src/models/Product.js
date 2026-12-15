const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, required: true, trim: true, maxlength: 2000 },
  price: { type: Number, min: 0, required: true },
  creator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  category: { type: String, trim: true, default: 'Handmade' },
  imageUrl: { type: String, trim: true, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('Product', productSchema);
