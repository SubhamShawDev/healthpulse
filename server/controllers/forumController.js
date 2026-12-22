const mongoose = require('mongoose');
const ForumPost = require('../models/ForumPost');
const { modelNameOf } = require('../utils/accounts');
const { FORUM_CATEGORIES } = require('../utils/library');
const { notify } = require('../utils/notify');

const PAGE_SIZE = 10;

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function canModerate(user, authorId) {
  return user.role === 'admin' || String(user._id) === String(authorId);
}

// GET /api/forum?category=&search=&page=
async function getPosts(req, res, next) {
  try {
    const filter = {};
    if (req.query.category) {
      if (!FORUM_CATEGORIES.includes(req.query.category)) return res.status(400).json({ success: false, message: 'Unknown category.' });
      filter.category = req.query.category;
    }
    if (req.query.search) {
      const regex = { $regex: escapeRegex(String(req.query.search).trim().slice(0, 100)), $options: 'i' };
      filter.$or = [{ title: regex }, { body: regex }];
    }
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const total = await ForumPost.countDocuments(filter);
    const posts = await ForumPost.find(filter)
      .sort({ lastActivityAt: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .populate('author', 'name role');
    res.json({
      success: true,
      posts: posts.map((p) => {
        const obj = p.toObject();
        obj.replyCount = p.replies.length;
        obj.body = p.body.length > 200 ? `${p.body.slice(0, 200)}...` : p.body;
        delete obj.replies;
        return obj;
      }),
      total,
      page,
      pages: Math.max(Math.ceil(total / PAGE_SIZE), 1),
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/forum/:id
async function getPost(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Discussion not found.' });
    const post = await ForumPost.findById(req.params.id).populate('author', 'name role').populate('replies.author', 'name role');
    if (!post) return res.status(404).json({ success: false, message: 'Discussion not found.' });
    res.json({ success: true, post });
  } catch (error) {
    next(error);
  }
}

// POST /api/forum   body: { title, body, category }
async function createPost(req, res, next) {
  try {
    const errors = {};
    const title = String(req.body.title || '').trim();
    const body = String(req.body.body || '').trim();
    if (title.length < 5) errors.title = 'The title must be at least 5 characters.';
    else if (title.length > 150) errors.title = 'The title must be 150 characters or fewer.';
    if (body.length < 10) errors.body = 'Please write at least 10 characters.';
    else if (body.length > 5000) errors.body = 'Your post must be 5000 characters or fewer.';
    if (!FORUM_CATEGORIES.includes(req.body.category)) errors.category = 'Please choose a category.';
    if (Object.keys(errors).length > 0) return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });

    const post = await ForumPost.create({ author: req.user._id, authorModel: modelNameOf(req.user), title, body, category: req.body.category });
    res.status(201).json({ success: true, message: 'Your discussion was posted.', post });
  } catch (error) {
    next(error);
  }
}

// POST /api/forum/:id/replies   body: { body }
async function addReply(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Discussion not found.' });
    const body = String(req.body.body || '').trim();
    if (body.length < 2) return res.status(400).json({ success: false, message: 'Please write a reply.', errors: { body: 'Please write a reply.' } });
    if (body.length > 2000) return res.status(400).json({ success: false, message: 'Replies must be 2000 characters or fewer.', errors: { body: 'Replies must be 2000 characters or fewer.' } });

    const post = await ForumPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Discussion not found.' });
    if (post.replies.length >= 500) return res.status(400).json({ success: false, message: 'This discussion is full.' });
    post.replies.push({ author: req.user._id, authorModel: modelNameOf(req.user), body });
    post.lastActivityAt = new Date();
    await post.save();

    if (String(post.author) !== String(req.user._id)) {
      await notify(post.author, {
        type: 'forum',
        title: 'New reply to your discussion',
        message: `${req.user.name} replied to "${post.title}".`,
        link: `/forum/${post._id}`,
      });
    }
    res.status(201).json({ success: true, message: 'Reply posted.' });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/forum/:id - the author or the admin (moderation)
async function deletePost(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Discussion not found.' });
    const post = await ForumPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Discussion not found.' });
    if (!canModerate(req.user, post.author)) return res.status(403).json({ success: false, message: 'You can only delete your own discussions.' });
    await post.deleteOne();
    if (req.user.role === 'admin' && String(post.author) !== String(req.user._id)) {
      await notify(post.author, {
        type: 'forum',
        title: 'Discussion removed',
        message: `Your discussion "${post.title}" was removed by a moderator because it did not follow the community guidelines.`,
      });
    }
    res.json({ success: true, message: 'Discussion deleted.' });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/forum/:id/replies/:replyId - the reply author or the admin
async function deleteReply(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Discussion not found.' });
    const post = await ForumPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Discussion not found.' });
    const reply = post.replies.id(req.params.replyId);
    if (!reply) return res.status(404).json({ success: false, message: 'Reply not found.' });
    if (!canModerate(req.user, reply.author)) return res.status(403).json({ success: false, message: 'You can only delete your own replies.' });
    reply.deleteOne();
    await post.save();
    res.json({ success: true, message: 'Reply deleted.' });
  } catch (error) {
    next(error);
  }
}

module.exports = { getPosts, getPost, createPost, addReply, deletePost, deleteReply };
