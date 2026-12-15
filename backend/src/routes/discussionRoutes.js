const express = require('express');
const {
  getAllDiscussions,
  createDiscussion,
  getDiscussion,
  updateDiscussion,
  addComment,
  deleteDiscussion
} = require('../controllers/discussionController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/', getAllDiscussions);
router.post('/', protect, createDiscussion);
router.get('/:id', getDiscussion);
router.put('/:id', protect, updateDiscussion);
router.post('/:id/comments', protect, addComment);
router.delete('/:id', protect, deleteDiscussion);

module.exports = router;
