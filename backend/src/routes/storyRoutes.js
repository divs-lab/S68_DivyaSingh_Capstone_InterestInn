const express = require('express');
const {
  getAllStories,
  createStory,
  getStory,
  updateStory,
  toggleLike,
  addComment,
  deleteStory
} = require('../controllers/storyController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/', getAllStories);
router.post('/', protect, createStory);
router.get('/:id', getStory);
router.put('/:id', protect, updateStory);
router.post('/:id/likes', protect, toggleLike);
router.post('/:id/comments', protect, addComment);
router.delete('/:id', protect, deleteStory);

module.exports = router;
