const mongoose = require('mongoose');
const { FORUM_CATEGORIES } = require('../utils/library');

// A discussion thread in the community forum. Replies are stored inside the post.
const replySchema = new mongoose.Schema(
  {
    // Inside an array, refPath must be the full path from the post: 'replies.authorModel'
    author: { type: mongoose.Schema.Types.ObjectId, refPath: 'replies.authorModel', required: true },
    // 'User' (patients and admin) or 'Doctor' - tells populate() which collection to look in
    authorModel: { type: String, enum: ['User', 'Doctor'], default: 'User' },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true }
);

const forumPostSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, refPath: 'authorModel', required: true },
    // 'User' (patients and admin) or 'Doctor' - tells populate() which collection to look in
    authorModel: { type: String, enum: ['User', 'Doctor'], default: 'User' },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    body: { type: String, required: true, trim: true, maxlength: 5000 },
    category: { type: String, enum: FORUM_CATEGORIES, required: true },
    replies: [replySchema],
    lastActivityAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

forumPostSchema.index({ lastActivityAt: -1 });

module.exports = mongoose.model('ForumPost', forumPostSchema);
