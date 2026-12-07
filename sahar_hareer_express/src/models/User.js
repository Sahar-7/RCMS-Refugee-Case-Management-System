const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const ROLES = ['admin', 'caseworker', 'viewer', 'client'];
const STAFF_ROLES = ['admin', 'caseworker', 'viewer'];

const userSchema = new mongoose.Schema(
  {
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^\S+@\S+\.\S+$/ },
    password: { type: String, required: true, minlength: 8, select: false },
    role: { type: String, enum: ROLES, default: 'caseworker' },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client' }, // only for role "client"
    title: String,
    phone: String,
    languages: [{ type: String }],
    preferredLanguage: { type: String, enum: ['en', 'fa', 'ps'], default: 'en' },
    permissions: [{ type: String, enum: ['reports.export', 'programs.manage', 'documents.review', 'referrals.manage'] }],
    isActive: { type: Boolean, default: true },
    mustChangePassword: { type: Boolean, default: false },
    passwordChangedAt: Date,
    lastLogin: Date,
    failedLogins: { type: Number, default: 0, select: false },
    lockedUntil: { type: Date, select: false },
    mfa: {
      enabled: { type: Boolean, default: false },
      secret: { type: String, select: false }, // encrypted (AES-256-GCM)
      pendingSecret: { type: String, select: false },
      recoveryCodes: { type: [String], select: false }, // bcrypt hashes
    },
    notificationPrefs: {
      messages: { type: Boolean, default: true },
      documents: { type: Boolean, default: true },
      tasks: { type: Boolean, default: true },
      appointments: { type: Boolean, default: true },
      cases: { type: Boolean, default: true },
      programs: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

userSchema.pre('save', async function hash() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 11);
  if (!this.isNew) this.passwordChangedAt = new Date();
});

userSchema.methods.checkPassword = function check(plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.virtual('isStaff').get(function isStaff() {
  return STAFF_ROLES.includes(this.role);
});

// Never send secrets to the browser
userSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.failedLogins;
    delete ret.lockedUntil;
    if (ret.mfa) ret.mfa = { enabled: !!ret.mfa.enabled };
    return ret;
  },
});

userSchema.statics.ROLES = ROLES;
userSchema.statics.STAFF_ROLES = STAFF_ROLES;

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
