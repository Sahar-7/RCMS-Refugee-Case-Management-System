const mongoose = require('mongoose');

// INTERNAL case notes. Never returned by client-portal endpoints.
const noteSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    case: { type: mongoose.Schema.Types.ObjectId, ref: 'Case', required: true, index: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true, trim: true, maxlength: 4000 },
    category: { type: String, enum: ['General', 'Phone Call', 'Home Visit', 'Office Visit', 'Referral'], default: 'General' },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Note || mongoose.model('Note', noteSchema);
