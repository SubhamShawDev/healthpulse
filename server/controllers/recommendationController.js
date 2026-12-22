const Recommendation = require('../models/Recommendation');
const { CATEGORIES, PRIORITIES, STATUSES } = require('../models/Recommendation');
const { buildRecommendations } = require('../utils/recommendationEngine');
const { notify } = require('../utils/notify');

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };

// Brings the stored recommendations up to date with the user's current data:
//  - new rules that now apply are added
//  - active ones are refreshed (the numbers in the text may have changed)
//  - completed / ignored ones keep the user's choice
//  - active ones whose rule no longer applies are removed
async function refreshRecommendations(user) {
  const fresh = await buildRecommendations(user);
  const existing = await Recommendation.find({ user: user._id });
  const existingByKey = {};
  existing.forEach((r) => {
    existingByKey[r.ruleKey] = r;
  });

  const newHighPriority = [];
  for (const rec of fresh) {
    const old = existingByKey[rec.ruleKey];
    if (!old) {
      // eslint-disable-next-line no-await-in-loop
      await Recommendation.create({ ...rec, user: user._id });
      if (rec.priority === 'high') newHighPriority.push(rec.title);
    } else if (old.status === 'active') {
      Object.assign(old, rec);
      // eslint-disable-next-line no-await-in-loop
      await old.save();
    }
  }

  const freshKeys = fresh.map((r) => r.ruleKey);
  await Recommendation.deleteMany({ user: user._id, status: 'active', ruleKey: { $nin: freshKeys } });

  if (newHighPriority.length > 0) {
    await notify(user._id, {
      type: 'recommendation',
      title: 'New high-priority recommendation',
      message: newHighPriority.join('; '),
      link: '/recommendations',
    });
  }
}

// GET /api/recommendations?category=&priority=&status=active
async function getRecommendations(req, res, next) {
  try {
    if (!req.user.adviceConsent) {
      return res.json({ success: true, consent: false, recommendations: [], counts: null });
    }

    const errors = {};
    const filter = { user: req.user._id };
    if (req.query.category) {
      if (!CATEGORIES.includes(req.query.category)) errors.category = 'Unknown category.';
      else filter.category = req.query.category;
    }
    if (req.query.priority) {
      if (!PRIORITIES.includes(req.query.priority)) errors.priority = 'Unknown priority.';
      else filter.priority = req.query.priority;
    }
    const status = req.query.status || 'active';
    if (status !== 'all') {
      if (!STATUSES.includes(status)) errors.status = 'Unknown status.';
      else filter.status = status;
    }
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the filters.', errors });
    }

    await refreshRecommendations(req.user);

    const recommendations = await Recommendation.find(filter);
    recommendations.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || a.category.localeCompare(b.category));

    const all = await Recommendation.find({ user: req.user._id }).select('status');
    const counts = { active: 0, completed: 0, ignored: 0 };
    all.forEach((r) => {
      counts[r.status] += 1;
    });

    res.json({ success: true, consent: true, recommendations, counts });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/recommendations/:id/status   body: { status: 'completed' | 'ignored' | 'active' }
async function updateStatus(req, res, next) {
  try {
    if (!STATUSES.includes(req.body.status)) {
      return res.status(400).json({ success: false, message: 'Status must be active, completed or ignored.' });
    }
    const rec = await Recommendation.findOne({ _id: req.params.id, user: req.user._id });
    if (!rec) return res.status(404).json({ success: false, message: 'Recommendation not found.' });

    rec.status = req.body.status;
    rec.statusChangedAt = new Date();
    await rec.save();
    const messages = {
      completed: 'Well done! Recommendation marked as completed.',
      ignored: 'Recommendation ignored. You can restore it from the Ignored tab.',
      active: 'Recommendation restored to your active list.',
    };
    res.json({ success: true, message: messages[rec.status], recommendation: rec });
  } catch (error) {
    next(error);
  }
}

// PUT /api/recommendations/consent   body: { adviceConsent: true | false }
// Without consent no recommendations are created. Withdrawing consent deletes them.
async function updateConsent(req, res, next) {
  try {
    if (typeof req.body.adviceConsent !== 'boolean') {
      return res.status(400).json({ success: false, message: 'adviceConsent must be true or false.' });
    }
    req.user.adviceConsent = req.body.adviceConsent;
    req.user.adviceConsentAt = req.body.adviceConsent ? new Date() : null;
    await req.user.save();

    if (!req.user.adviceConsent) {
      await Recommendation.deleteMany({ user: req.user._id });
    }
    const message = req.user.adviceConsent
      ? 'Thank you. Personalised recommendations are now turned on.'
      : 'Consent withdrawn. Your recommendations have been deleted and no new ones will be created.';
    res.json({ success: true, message, user: req.user });
  } catch (error) {
    next(error);
  }
}

module.exports = { getRecommendations, updateStatus, updateConsent, refreshRecommendations };
