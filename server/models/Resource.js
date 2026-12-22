const mongoose = require('mongoose');
const { RESOURCE_TYPES, LIBRARY_CATEGORIES } = require('../utils/library');

// A library item added by the admin: an article (text) or an uploaded video / podcast file.
// Ratings and reviews from users are stored inside the resource.
const reviewSchema = new mongoose.Schema(
  {
    // Inside an array, refPath must be the full path from the resource: 'reviews.userModel'
    user: { type: mongoose.Schema.Types.ObjectId, refPath: 'reviews.userModel', required: true },
    // 'User' or 'Doctor' - tells populate() which collection the reviewer is in
    userModel: { type: String, enum: ['User', 'Doctor'], default: 'User' },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { timestamps: true }
);

const resourceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    type: { type: String, enum: RESOURCE_TYPES, required: true },
    category: { type: String, enum: LIBRARY_CATEGORIES, required: true },
    topics: [{ type: String, trim: true, lowercase: true }],
    summary: { type: String, required: true, trim: true, maxlength: 500 }, // short, clear description
    content: { type: String, trim: true, maxlength: 20000, default: '' }, // article text
    // Who wrote / produced it, so users can judge where the information comes from
    source: { type: String, required: true, trim: true, maxlength: 150 },
    sourceUrl: { type: String, trim: true, maxlength: 300, default: '' },
    durationMinutes: { type: Number, min: 1, max: 600, default: null },
    media: {
      storedName: String,
      originalName: String,
      mimeType: String,
      size: Number,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviews: [reviewSchema],
    ratingAverage: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

resourceSchema.index({ category: 1, type: 1 });
resourceSchema.index({ title: 'text', summary: 'text', topics: 'text', content: 'text' });

// Recalculates the average rating after a review is added, changed or removed
resourceSchema.methods.updateRating = function updateRating() {
  this.ratingCount = this.reviews.length;
  this.ratingAverage = this.ratingCount
    ? Math.round((this.reviews.reduce((sum, r) => sum + r.rating, 0) / this.ratingCount) * 10) / 10
    : 0;
};

module.exports = mongoose.model('Resource', resourceSchema);
