const mongoose = require('mongoose');

const CATEGORIES = ['Nutrition', 'Exercise', 'Vitals', 'Lifestyle'];
const PRIORITIES = ['high', 'medium', 'low'];
const STATUSES = ['active', 'completed', 'ignored'];

// One personalised recommendation, created by utils/recommendationEngine.js.
// ruleKey says which rule created it, so the same advice is never stored twice for a user.
const recommendationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    ruleKey: { type: String, required: true },
    category: { type: String, enum: CATEGORIES, required: true },
    priority: { type: String, enum: PRIORITIES, required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    reason: { type: String, required: true }, // why the user is seeing it (which data was used)
    steps: [{ type: String }], // clear, actionable steps
    link: { type: String, default: '' }, // page inside Healthpulse with more help
    linkLabel: { type: String, default: '' },
    status: { type: String, enum: STATUSES, default: 'active' },
    statusChangedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

recommendationSchema.index({ user: 1, ruleKey: 1 }, { unique: true });

module.exports = mongoose.model('Recommendation', recommendationSchema);
module.exports.CATEGORIES = CATEGORIES;
module.exports.PRIORITIES = PRIORITIES;
module.exports.STATUSES = STATUSES;
