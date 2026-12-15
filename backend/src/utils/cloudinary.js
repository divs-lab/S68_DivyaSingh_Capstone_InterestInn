const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

const configured = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME
  && process.env.CLOUDINARY_API_KEY
  && process.env.CLOUDINARY_API_SECRET
);

const storage = configured
  ? new CloudinaryStorage({
    cloudinary,
    params: {
      folder: 'interestinn',
      allowed_formats: ['jpg', 'png', 'jpeg', 'gif', 'webp']
    }
  })
  : undefined;

module.exports = { cloudinary, storage, configured };