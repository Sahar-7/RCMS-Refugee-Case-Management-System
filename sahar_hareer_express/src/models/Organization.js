const mongoose = require('mongoose');

// Each organization's staff, clients and records are isolated by this id.
const organizationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    address: String,
    phone: String,
    email: String,
    emergencyInstructions: {
      type: String,
      default: 'If you are in danger or have a medical emergency, call 911. Messages in this portal are not monitored 24/7.',
    },
    officeHours: { type: String, default: 'Monday–Friday, 9:00 AM – 5:00 PM' },
    privacyNotice: { type: String, default: '' },
    settings: {
      aiEnabled: { type: Boolean, default: true },
      defaultLanguage: { type: String, enum: ['en', 'fa', 'ps'], default: 'en' },
      documentRetentionYears: { type: Number, default: 7, min: 1, max: 50 },
      requireStaffMfa: { type: Boolean, default: false },
    },
    isActive: { type: Boolean, default: true },
    seedComplete: { type: Boolean, default: true }, // false only while sample data is being loaded
  },
  { timestamps: true }
);

module.exports = mongoose.models.Organization || mongoose.model('Organization', organizationSchema);
