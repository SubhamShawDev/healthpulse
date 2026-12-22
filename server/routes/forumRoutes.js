const express = require('express');
const { getPosts, getPost, createPost, addReply, deletePost, deleteReply } = require('../controllers/forumController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

// Users, doctors and the admin (moderator) can all take part
router.use(protect);

router.get('/', getPosts);
router.post('/', createPost);
router.get('/:id', getPost);
router.post('/:id/replies', addReply);
router.delete('/:id', deletePost);
router.delete('/:id/replies/:replyId', deleteReply);

module.exports = router;
