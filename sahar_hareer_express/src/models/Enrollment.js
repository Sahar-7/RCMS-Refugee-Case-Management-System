const mongoose = require('mongoose');

const enrollmentSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    program: { type: mongoose.Schema.Types.ObjectId, ref: 'Program', required: true, index: true },
    status: { type: String, enum: ['Pending', 'Active', 'Completed', 'Withdrawn', 'Waitlisted'], default: 'Pending' },
    enrolledAt: { type: Date, default: Date.now },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    completionDate: Date,
    progress: { type: Number, min: 0, max: 100, default: 0 },
    attendance: [{ date: Date, session: String, present: Boolean }],
    notes: { type: String, maxlength: 1000 }, // staff only
  },
  { timestamps: true }
);

enrollmentSchema.index({ program: 1, client: 1 }, { unique: true });

enrollmentSchema.virtual('attendanceRate').get(function rate() {
  if (!this.attendance?.length) return null;
  return Math.round((this.attendance.filter((a) => a.present).length / this.attendance.length) * 100);
});
enrollmentSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.models.Enrollment || mongoose.model('Enrollment', enrollmentSchema);
