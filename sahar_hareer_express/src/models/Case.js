const mongoose = require('mongoose');

const STAGES = ['Intake', 'In Progress', 'Awaiting Documents', 'Resolved'];
const TYPES = ['Housing', 'Employment', 'Legal', 'Medical', 'Education', 'Benefits'];

const checklistSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  dueDate: Date,
  done: { type: Boolean, default: false },
});

const caseSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    type: { type: String, enum: TYPES, required: true },
    priority: { type: String, enum: ['Low', 'Medium', 'High', 'Urgent'], default: 'Medium' },
    stage: { type: String, enum: STAGES, default: 'Intake' },
    description: { type: String, default: '', maxlength: 2000 },
    openedAt: { type: Date, default: Date.now },
    dueDate: Date,
    followUpDate: Date,
    resolvedAt: Date,
    tasks: [checklistSchema], // internal staff checklist
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    escalation: {
      isEscalated: { type: Boolean, default: false },
      reason: String,
      at: Date,
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    statusHistory: [{
      from: String,
      to: String,
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      byName: String,
      at: { type: Date, default: Date.now },
    }],
    // Plain-language updates that the client CAN see in their portal
    clientUpdates: [{
      message: { type: String, required: true, maxlength: 1000 },
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      byName: String,
      at: { type: Date, default: Date.now },
    }],
    aiSummary: { text: String, generatedAt: Date, source: String },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

caseSchema.index({ organization: 1, stage: 1 });

caseSchema.virtual('progress').get(function progress() {
  if (!this.tasks || !this.tasks.length) return this.stage === 'Resolved' ? 100 : 0;
  return Math.round((this.tasks.filter((t) => t.done).length / this.tasks.length) * 100);
});

caseSchema.virtual('isOverdue').get(function overdue() {
  return !!(this.dueDate && this.stage !== 'Resolved' && this.dueDate < new Date());
});

caseSchema.pre('save', function stamp() {
  if (this.isModified('stage')) {
    this.resolvedAt = this.stage === 'Resolved' ? this.resolvedAt || new Date() : undefined;
  }
});

caseSchema.statics.STAGES = STAGES;
caseSchema.statics.TYPES = TYPES;

module.exports = mongoose.models.Case || mongoose.model('Case', caseSchema);
