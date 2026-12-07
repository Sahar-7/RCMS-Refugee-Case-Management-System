const mongoose = require('mongoose');

// Tasks assigned to a client (shown in their portal) or to a staff member.
const taskSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '', maxlength: 2000 },
    audience: { type: String, enum: ['client', 'staff'], default: 'client' },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', index: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    case: { type: mongoose.Schema.Types.ObjectId, ref: 'Case' },
    program: { type: mongoose.Schema.Types.ObjectId, ref: 'Program' },
    dueDate: Date,
    priority: { type: String, enum: ['Low', 'Medium', 'High', 'Urgent'], default: 'Medium' },
    status: { type: String, enum: ['Open', 'Submitted', 'Completed', 'Cancelled'], default: 'Open' },
    requiresVerification: { type: Boolean, default: false }, // client marks done -> "Submitted" until staff verifies
    clientNote: { type: String, maxlength: 1000 },
    completedAt: Date,
    completedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, toJSON: { virtuals: true } }
);

taskSchema.index({ organization: 1, status: 1, dueDate: 1 });

taskSchema.virtual('isOverdue').get(function overdue() {
  return !!(this.dueDate && ['Open'].includes(this.status) && this.dueDate < new Date());
});

module.exports = mongoose.models.Task || mongoose.model('Task', taskSchema);
