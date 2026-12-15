const express = require('express');
const {
  getCircles,
  createCircle,
  getCircle,
  joinCircle,
  leaveCircle,
  addCirclePost,
  deleteCircle
} = require('../controllers/circleController');
const { protect, optionalAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', optionalAuth, getCircles);
router.post('/', protect, createCircle);
router.get('/:id', optionalAuth, getCircle);
router.post('/:id/join', protect, joinCircle);
router.delete('/:id/membership', protect, leaveCircle);
router.post('/:id/posts', protect, addCirclePost);
router.delete('/:id', protect, deleteCircle);

module.exports = router;
