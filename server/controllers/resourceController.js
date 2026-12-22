const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Resource = require('../models/Resource');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const { modelNameOf } = require('../utils/accounts');
const Vital = require('../models/Vital');
const { RESOURCE_TYPES, LIBRARY_CATEGORIES } = require('../utils/library');
const { detectConditions } = require('../utils/recommendationEngine');

const MEDIA_DIR = path.join(__dirname, '..', 'uploads', 'library');
const PAGE_SIZE = 12;

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Removes the long article text and reviews when sending lists
function listItem(resource, savedIds = []) {
  const obj = resource.toObject();
  delete obj.content;
  delete obj.reviews;
  obj.saved = savedIds.includes(String(resource._id));
  return obj;
}

function savedIdsOf(user) {
  return (user.readingList || []).map((item) => String(item.resource));
}

// ---------------- Browsing (all logged-in users) ----------------

// GET /api/resources?search=&category=&type=&topic=&sort=newest|rating|title&page=
async function getResources(req, res, next) {
  try {
    const filter = {};
    if (req.query.category) {
      if (!LIBRARY_CATEGORIES.includes(req.query.category)) return res.status(400).json({ success: false, message: 'Unknown category.' });
      filter.category = req.query.category;
    }
    if (req.query.type) {
      if (!RESOURCE_TYPES.includes(req.query.type)) return res.status(400).json({ success: false, message: 'Unknown type.' });
      filter.type = req.query.type;
    }
    if (req.query.topic) filter.topics = String(req.query.topic).toLowerCase().trim();
    if (req.query.search) {
      // Keyword search in title, summary, topics, source and article text
      const words = String(req.query.search).trim().slice(0, 100).split(/\s+/).filter(Boolean);
      filter.$and = words.map((word) => {
        const regex = { $regex: escapeRegex(word), $options: 'i' };
        return { $or: [{ title: regex }, { summary: regex }, { topics: regex }, { source: regex }, { content: regex }] };
      });
    }

    const sorts = { newest: { createdAt: -1 }, rating: { ratingAverage: -1, ratingCount: -1 }, title: { title: 1 } };
    const sort = sorts[req.query.sort] || sorts.newest;
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

    const total = await Resource.countDocuments(filter);
    const resources = await Resource.find(filter).sort(sort).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE);
    const topics = await Resource.distinct('topics');

    res.json({
      success: true,
      resources: resources.map((r) => listItem(r, savedIdsOf(req.user))),
      total,
      page,
      pages: Math.max(Math.ceil(total / PAGE_SIZE), 1),
      topics: topics.sort(),
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/resources/recommended - based on interests, medical conditions and recent vitals
async function getRecommended(req, res, next) {
  try {
    const categories = new Set(req.user.interests || []);
    const reasons = [];
    if (categories.size) reasons.push('your interests');

    if (req.user.role === 'user') {
      const c = detectConditions(req.user.medicalConditions);
      if (c.heart || c.hypertension || c.cholesterol) categories.add('Heart Health');
      if (c.diabetes) categories.add('Diabetes');
      if (c.heart || c.hypertension || c.diabetes || c.cholesterol) reasons.push('your health profile');
      const bmi = req.user.height && req.user.weight ? req.user.weight / (req.user.height / 100) ** 2 : null;
      if (bmi && bmi >= 25) categories.add('Weight Management');

      const abnormal = await Vital.find({ user: req.user._id, status: { $ne: 'normal' }, recordedAt: { $gte: new Date(Date.now() - 30 * 86400000) } }).distinct('type');
      if (abnormal.includes('bloodPressure') || abnormal.includes('cholesterol') || abnormal.includes('heartRate')) categories.add('Heart Health');
      if (abnormal.includes('bloodSugar')) categories.add('Diabetes');
      if (abnormal.length) reasons.push('your recent vital signs');
    }

    const saved = savedIdsOf(req.user);
    let resources = [];
    if (categories.size) {
      resources = await Resource.find({ category: { $in: [...categories] }, _id: { $nin: saved } })
        .sort({ ratingAverage: -1, createdAt: -1 })
        .limit(6);
    }
    // Not enough personal matches: fill up with the best-rated resources
    if (resources.length < 6) {
      const more = await Resource.find({ _id: { $nin: [...saved, ...resources.map((r) => r._id)] } })
        .sort({ ratingAverage: -1, createdAt: -1 })
        .limit(6 - resources.length);
      resources = [...resources, ...more];
    }
    res.json({
      success: true,
      reason: reasons.length ? `Based on ${reasons.join(', ')}.` : 'Popular in the library. Choose your interests for personal suggestions.',
      resources: resources.map((r) => listItem(r, saved)),
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/resources/:id
async function getResource(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Resource not found.' });
    const resource = await Resource.findById(req.params.id).populate('reviews.user', 'name');
    if (!resource) return res.status(404).json({ success: false, message: 'Resource not found.' });
    const obj = resource.toObject();
    obj.saved = savedIdsOf(req.user).includes(String(resource._id));
    obj.myReview = resource.reviews.find((r) => r.user && String(r.user._id) === String(req.user._id)) || null;
    obj.reviews = obj.reviews.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    res.json({ success: true, resource: obj });
  } catch (error) {
    next(error);
  }
}

// POST /api/resources/:id/reviews   body: { rating, comment } - adds or updates my review
async function saveReview(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Resource not found.' });
    const rating = Number(req.body.rating);
    const comment = String(req.body.comment || '').trim();
    const errors = {};
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.rating = 'Please choose a rating from 1 to 5 stars.';
    if (comment.length > 500) errors.comment = 'Your review must be 500 characters or fewer.';
    if (Object.keys(errors).length > 0) return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });

    const resource = await Resource.findById(req.params.id);
    if (!resource) return res.status(404).json({ success: false, message: 'Resource not found.' });
    const existing = resource.reviews.find((r) => String(r.user) === String(req.user._id));
    if (existing) {
      existing.rating = rating;
      existing.comment = comment;
    } else {
      resource.reviews.push({ user: req.user._id, userModel: modelNameOf(req.user), rating, comment });
    }
    resource.updateRating();
    await resource.save();
    res.json({ success: true, message: existing ? 'Your review was updated.' : 'Thank you for your review.' });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/resources/:id/reviews/:reviewId - my own review, or any review for the admin
async function deleteReview(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Resource not found.' });
    const resource = await Resource.findById(req.params.id);
    if (!resource) return res.status(404).json({ success: false, message: 'Resource not found.' });
    const review = resource.reviews.id(req.params.reviewId);
    if (!review) return res.status(404).json({ success: false, message: 'Review not found.' });
    if (String(review.user) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'You can only delete your own review.' });
    }
    review.deleteOne();
    resource.updateRating();
    await resource.save();
    res.json({ success: true, message: 'Review deleted.' });
  } catch (error) {
    next(error);
  }
}

// ---------------- Reading list ----------------

// GET /api/reading-list
async function getReadingList(req, res, next) {
  try {
    // req.user may be a patient (User) or a doctor (Doctor) - both have a reading list
    const AccountModel = req.user.role === 'doctor' ? Doctor : User;
    const user = await AccountModel.findById(req.user._id).populate('readingList.resource');
    // Skip items whose resource was deleted by the admin
    const items = user.readingList
      .filter((item) => item.resource)
      .map((item) => ({ ...listItem(item.resource, savedIdsOf(user)), addedAt: item.addedAt, completed: item.completed }))
      .sort((a, b) => new Date(b.addedAt) - new Date(a.addedAt));
    res.json({ success: true, items });
  } catch (error) {
    next(error);
  }
}

// POST /api/reading-list/:resourceId
async function addToReadingList(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.resourceId) || !(await Resource.exists({ _id: req.params.resourceId }))) {
      return res.status(404).json({ success: false, message: 'Resource not found.' });
    }
    if (savedIdsOf(req.user).includes(String(req.params.resourceId))) {
      return res.status(409).json({ success: false, message: 'This resource is already in your reading list.' });
    }
    if (req.user.readingList.length >= 200) {
      return res.status(400).json({ success: false, message: 'Your reading list is full (200 items).' });
    }
    req.user.readingList.push({ resource: req.params.resourceId });
    await req.user.save();
    res.status(201).json({ success: true, message: 'Saved to your reading list.' });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/reading-list/:resourceId   body: { completed: true | false }
async function updateReadingItem(req, res, next) {
  try {
    if (typeof req.body.completed !== 'boolean') return res.status(400).json({ success: false, message: 'completed must be true or false.' });
    const item = req.user.readingList.find((i) => String(i.resource) === String(req.params.resourceId));
    if (!item) return res.status(404).json({ success: false, message: 'This resource is not in your reading list.' });
    item.completed = req.body.completed;
    await req.user.save();
    res.json({ success: true, message: item.completed ? 'Marked as finished.' : 'Marked as not finished.' });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/reading-list/:resourceId
async function removeFromReadingList(req, res, next) {
  try {
    const before = req.user.readingList.length;
    req.user.readingList = req.user.readingList.filter((i) => String(i.resource) !== String(req.params.resourceId));
    if (req.user.readingList.length === before) {
      return res.status(404).json({ success: false, message: 'This resource is not in your reading list.' });
    }
    await req.user.save();
    res.json({ success: true, message: 'Removed from your reading list.' });
  } catch (error) {
    next(error);
  }
}

// PUT /api/resources/interests   body: { interests: [...] }
async function updateInterests(req, res, next) {
  try {
    const interests = Array.isArray(req.body.interests) ? [...new Set(req.body.interests)] : null;
    if (!interests || interests.some((i) => !LIBRARY_CATEGORIES.includes(i))) {
      return res.status(400).json({ success: false, message: 'Please choose interests from the list.' });
    }
    req.user.interests = interests;
    await req.user.save();
    res.json({ success: true, message: 'Your interests were saved.', user: req.user });
  } catch (error) {
    next(error);
  }
}

// ---------------- Admin: manage the library ----------------

function validateResource(body, file, existing) {
  const errors = {};
  const values = {};
  const text = (v) => String(v ?? '').trim();

  values.title = text(body.title);
  if (values.title.length < 3) errors.title = 'Title must be at least 3 characters.';
  else if (values.title.length > 150) errors.title = 'Title must be 150 characters or fewer.';

  values.type = body.type;
  if (!RESOURCE_TYPES.includes(values.type)) errors.type = 'Please choose article, video or podcast.';

  values.category = body.category;
  if (!LIBRARY_CATEGORIES.includes(values.category)) errors.category = 'Please choose a category.';

  values.summary = text(body.summary);
  if (values.summary.length < 20) errors.summary = 'Please write a clear description (at least 20 characters).';
  else if (values.summary.length > 500) errors.summary = 'Description must be 500 characters or fewer.';

  values.source = text(body.source);
  if (values.source.length < 2) errors.source = 'Please say who wrote or produced this resource.';
  else if (values.source.length > 150) errors.source = 'Source must be 150 characters or fewer.';

  values.sourceUrl = text(body.sourceUrl);
  if (values.sourceUrl && !/^https?:\/\/[^\s]+$/i.test(values.sourceUrl)) errors.sourceUrl = 'Please enter a valid web address starting with http:// or https://.';

  const topicList = Array.isArray(body.topics) ? body.topics : text(body.topics).split(',');
  values.topics = [...new Set(topicList.map((t) => text(t).toLowerCase()).filter(Boolean))];
  if (values.topics.length > 10) errors.topics = 'Use at most 10 topics.';
  else if (values.topics.some((t) => t.length > 30)) errors.topics = 'Each topic must be 30 characters or fewer.';

  values.content = text(body.content);
  if (values.type === 'article' && values.content.length < 100) errors.content = 'Articles need at least 100 characters of text.';
  if (values.content.length > 20000) errors.content = 'Article text must be 20000 characters or fewer.';

  if (text(body.durationMinutes)) {
    const minutes = Number(body.durationMinutes);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) errors.durationMinutes = 'Duration must be a whole number from 1 to 600 minutes.';
    else values.durationMinutes = minutes;
  } else values.durationMinutes = null;

  // Videos and podcasts need a media file (new upload, or the one already saved)
  if (values.type === 'video') {
    if (file && !file.mimetype.startsWith('video/')) errors.file = 'Please upload a video file (MP4 or WebM) for a video.';
    else if (!file && !(existing?.media?.mimeType || '').startsWith('video/')) errors.file = 'Please upload the video file.';
  }
  if (values.type === 'podcast') {
    if (file && !file.mimetype.startsWith('audio/')) errors.file = 'Please upload an audio file (MP3, WAV or OGG) for a podcast.';
    else if (!file && !(existing?.media?.mimeType || '').startsWith('audio/')) errors.file = 'Please upload the audio file.';
  }
  if (values.type === 'article' && file) errors.file = 'Articles do not need a media file.';
  return { errors, values };
}

function removeMedia(media) {
  if (media && media.storedName) fs.unlink(path.join(MEDIA_DIR, media.storedName), () => {});
}

// POST /api/admin/resources   (multipart: fields + optional "file")
async function createResource(req, res, next) {
  try {
    const { errors, values } = validateResource(req.body, req.file, null);
    if (Object.keys(errors).length > 0) {
      if (req.file) fs.unlink(req.file.path, () => {});
      return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
    }
    if (req.file) {
      values.media = { storedName: req.file.filename, originalName: req.file.originalname, mimeType: req.file.mimetype, size: req.file.size };
    }
    const resource = await Resource.create({ ...values, createdBy: req.user._id });
    return res.status(201).json({ success: true, message: 'Resource added to the library.', resource });
  } catch (error) {
    if (req.file) fs.unlink(req.file.path, () => {});
    return next(error);
  }
}

// PUT /api/admin/resources/:id
async function updateResource(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Resource not found.' });
    const resource = await Resource.findById(req.params.id);
    if (!resource) {
      if (req.file) fs.unlink(req.file.path, () => {});
      return res.status(404).json({ success: false, message: 'Resource not found.' });
    }
    const { errors, values } = validateResource(req.body, req.file, resource);
    if (Object.keys(errors).length > 0) {
      if (req.file) fs.unlink(req.file.path, () => {});
      return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
    }
    if (req.file) {
      removeMedia(resource.media);
      values.media = { storedName: req.file.filename, originalName: req.file.originalname, mimeType: req.file.mimetype, size: req.file.size };
    } else if (values.type === 'article' && resource.media?.storedName) {
      removeMedia(resource.media); // changed to an article: the old media file is no longer needed
      values.media = undefined;
    }
    Object.assign(resource, values);
    await resource.save();
    return res.json({ success: true, message: 'Resource updated.', resource });
  } catch (error) {
    if (req.file) fs.unlink(req.file.path, () => {});
    return next(error);
  }
}

// DELETE /api/admin/resources/:id - also removes it from every reading list
async function deleteResource(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Resource not found.' });
    const resource = await Resource.findByIdAndDelete(req.params.id);
    if (!resource) return res.status(404).json({ success: false, message: 'Resource not found.' });
    removeMedia(resource.media);
    await User.updateMany({}, { $pull: { readingList: { resource: resource._id } } });
    await Doctor.updateMany({}, { $pull: { readingList: { resource: resource._id } } });
    return res.json({ success: true, message: 'Resource deleted.' });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getResources,
  getRecommended,
  getResource,
  saveReview,
  deleteReview,
  getReadingList,
  addToReadingList,
  updateReadingItem,
  removeFromReadingList,
  updateInterests,
  createResource,
  updateResource,
  deleteResource,
  MEDIA_DIR,
};
