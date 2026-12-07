const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    caseworker: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    case: { type: mongoose.Schema.Types.ObjectId, ref: 'Case' },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    type: { type: String, enum: ['Intake', 'Follow-up', 'Home Visit', 'Medical', 'Legal', 'Employment', 'Program'], default: 'Follow-up' },
    startsAt: { type: Date, required: true },
    durationMin: { type: Number, default: 60, min: 15, max: 480 },
    mode: { type: String, enum: ['In person', 'Virtual', 'Phone'], default: 'In person' },
    location: { type: String, default: 'Office' },
    meetingLink: String,
    interpreterNeeded: { type: Boolean, default: false },
    status: { type: String, enum: ['Scheduled', 'Confirmed', 'Completed', 'No-show', 'Cancelled'], default: 'Scheduled' },
    internalNotes: { type: String, maxlength: 2000 }, // staff only
    changeRequest: {
      type: { type: String, enum: ['Reschedule', 'Cancel'] },
      reason: String,
      preferredTime: String,
      status: { type: String, enum: ['Pending', 'Approved', 'Declined'] },
      requestedAt: Date,
    },
    lastReminderAt: Date,
  },
  { timestamps: true }
);

appointmentSchema.index({ organization: 1, startsAt: 1 });

module.exports = mongoose.models.Appointment || mongoose.model('Appointment', appointmentSchema);
