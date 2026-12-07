const router = require('express').Router();
const bcrypt = require('bcryptjs');
const QRCode = require('qrcode');
const { User, Session, Organization } = require('../models');
const {
  createSession, signMfaToken, verifyMfaToken, requireAuth,
} = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errors');
const { logActivity } = require('../utils/activity');
const { notify, adminsOf } = require('../utils/notify');
const {
  encrypt, decrypt, generateTotpSecret, verifyTotp, otpauthUri, randomCode, strongPassword,
} = require('../utils/security');

const GENERIC_FAIL = 'Invalid email or password.';
const MAX_FAILS = 5;

async function sessionPayload(user, req) {
  const token = await createSession(user, req);
  const org = await Organization.findById(user.organization).select('name emergencyInstructions officeHours settings');
  return {
    token,
    user: user.toJSON(),
    organization: org,
    mustChangePassword: user.mustChangePassword,
    mfaSetupRecommended: user.role !== 'client' && !user.mfa?.enabled && !!org?.settings?.requireStaffMfa,
  };
}

// POST /api/auth/login
router.post('/login', asyncHandler(async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.toLowerCase().trim() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });

  const user = await User.findOne({ email }).select('+password +failedLogins +lockedUntil');
  if (user?.lockedUntil && user.lockedUntil > new Date()) {
    return res.status(429).json({ error: 'Too many failed attempts. Try again in 15 minutes.' });
  }
  if (!user || !user.isActive || !(await user.checkPassword(password))) {
    if (user) {
      user.failedLogins = (user.failedLogins || 0) + 1;
      if (user.failedLogins >= MAX_FAILS) { user.lockedUntil = new Date(Date.now() + 15 * 60000); user.failedLogins = 0; }
      await user.save();
      await logActivity(req, 'login_failed', 'User', user._id, 'Failed sign-in attempt', user);
    }
    return res.status(401).json({ error: GENERIC_FAIL });
  }
  user.failedLogins = 0;
  user.lockedUntil = undefined;
  await user.save();

  if (user.mfa?.enabled) {
    return res.json({ mfaRequired: true, mfaToken: signMfaToken(user) });
  }
  user.lastLogin = new Date();
  await user.save();
  await logActivity(req, 'login', 'User', user._id, `${user.name} signed in`, user);
  return res.json(await sessionPayload(user, req));
}));

// POST /api/auth/mfa/verify  { mfaToken, code }  (code = 6-digit app code or a recovery code)
router.post('/mfa/verify', asyncHandler(async (req, res) => {
  let payload;
  try { payload = verifyMfaToken(String(req.body.mfaToken || '')); } catch (e) {
    return res.status(401).json({ error: 'Verification expired. Please sign in again.' });
  }
  const user = await User.findById(payload.sub).select('+mfa.secret +mfa.recoveryCodes');
  if (!user || !user.isActive || !user.mfa?.enabled) return res.status(401).json({ error: GENERIC_FAIL });
  const code = String(req.body.code || '').trim().toUpperCase();
  let ok = verifyTotp(decrypt(user.mfa.secret), code);
  if (!ok && code.length >= 8) {
    for (let i = 0; i < (user.mfa.recoveryCodes || []).length; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      if (await bcrypt.compare(code, user.mfa.recoveryCodes[i])) {
        user.mfa.recoveryCodes.splice(i, 1); // each recovery code works once
        ok = true;
        await logActivity(req, 'security', 'User', user._id, 'Signed in with a recovery code', user);
        break;
      }
    }
  }
  if (!ok) {
    await logActivity(req, 'login_failed', 'User', user._id, 'Wrong two-step verification code', user);
    return res.status(401).json({ error: 'That code is not correct. Please try again.' });
  }
  user.lastLogin = new Date();
  await user.save();
  await logActivity(req, 'login', 'User', user._id, `${user.name} signed in (2-step verified)`, user);
  return res.json(await sessionPayload(user, req));
}));

// POST /api/auth/forgot-password { email }
// No email service is configured, so the request is routed to the organization's admins,
// who set a temporary password. The response is identical whether or not the account exists.
router.post('/forgot-password', asyncHandler(async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.toLowerCase().trim() : '';
  const user = email ? await User.findOne({ email, isActive: true }) : null;
  if (user) {
    await notify(user.organization, await adminsOf(user.organization), {
      title: 'Password reset requested',
      message: `${user.name} (${user.role}) asked for a password reset.`,
      category: 'system',
      link: '/team',
    });
    await logActivity(req, 'security', 'User', user._id, 'Password reset requested', user);
  }
  res.json({ message: 'If this account exists, an administrator has been notified and will contact you with a temporary password.' });
}));

// ---------- Everything below requires a signed-in user ----------
router.use(requireAuth);

router.get('/me', asyncHandler(async (req, res) => {
  const org = await Organization.findById(req.orgId).select('name emergencyInstructions officeHours settings');
  res.json({ user: req.user, organization: org });
}));

// POST /api/auth/logout -> revokes this session
router.post('/logout', asyncHandler(async (req, res) => {
  req.session.revokedAt = new Date();
  await req.session.save();
  await logActivity(req, 'logout', 'User', req.user._id, `${req.user.name} signed out`);
  res.json({ message: 'Signed out' });
}));

// POST /api/auth/change-password { currentPassword, newPassword }
router.post('/change-password', asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.checkPassword(String(currentPassword || '')))) return res.status(400).json({ error: 'Current password is incorrect.' });
  if (!strongPassword(newPassword)) return res.status(400).json({ error: 'Use at least 8 characters with letters and numbers.' });
  user.password = newPassword;
  user.mustChangePassword = false;
  await user.save();
  // End every other session; keep this one
  await Session.updateMany({ user: user._id, _id: { $ne: req.session._id }, revokedAt: null }, { revokedAt: new Date() });
  await logActivity(req, 'security', 'User', user._id, 'Changed password');
  const token = await createSession(user, req); // new token (old one predates passwordChangedAt)
  req.session.revokedAt = new Date();
  await req.session.save();
  res.json({ message: 'Password updated', token });
}));

// Sessions (signed-in devices)
router.get('/sessions', asyncHandler(async (req, res) => {
  const list = await Session.find({ user: req.user._id, revokedAt: null, expiresAt: { $gt: new Date() } }).sort('-createdAt').lean();
  res.json(list.map((s) => ({ _id: s._id, createdAt: s.createdAt, userAgent: s.userAgent, current: String(s._id) === String(req.session._id) })));
}));
router.delete('/sessions/:id', asyncHandler(async (req, res) => {
  const s = await Session.findOne({ _id: req.params.id, user: req.user._id });
  if (!s) return res.status(404).json({ error: 'Session not found' });
  s.revokedAt = new Date();
  await s.save();
  await logActivity(req, 'security', 'User', req.user._id, 'Signed out a device');
  return res.json({ message: 'Session ended' });
}));

// ---------- Two-step verification (TOTP) setup, staff accounts ----------
router.post('/mfa/setup', asyncHandler(async (req, res) => {
  if (req.user.role === 'client') return res.status(403).json({ error: 'Not available for this account.' });
  const secretB32 = generateTotpSecret();
  await User.updateOne({ _id: req.user._id }, { 'mfa.pendingSecret': encrypt(secretB32) });
  const uri = otpauthUri(secretB32, req.user.email);
  res.json({ secret: secretB32, otpauthUrl: uri, qrCode: await QRCode.toDataURL(uri) });
}));

router.post('/mfa/enable', asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+mfa.pendingSecret');
  if (!user.mfa?.pendingSecret) return res.status(400).json({ error: 'Start setup first.' });
  const secretB32 = decrypt(user.mfa.pendingSecret);
  if (!verifyTotp(secretB32, req.body.code)) return res.status(400).json({ error: 'That code is not correct.' });
  const codes = Array.from({ length: 8 }, () => randomCode(10));
  user.mfa.secret = encrypt(secretB32);
  user.mfa.pendingSecret = undefined;
  user.mfa.enabled = true;
  user.mfa.recoveryCodes = await Promise.all(codes.map((c) => bcrypt.hash(c, 10)));
  await user.save();
  await logActivity(req, 'security', 'User', user._id, 'Enabled two-step verification');
  res.json({ message: 'Two-step verification is on', recoveryCodes: codes });
}));

router.post('/mfa/disable', asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password +mfa.secret');
  if (!(await user.checkPassword(String(req.body.password || '')))) return res.status(400).json({ error: 'Password is incorrect.' });
  if (!user.mfa?.enabled || !verifyTotp(decrypt(user.mfa.secret), req.body.code)) return res.status(400).json({ error: 'That code is not correct.' });
  user.mfa = { enabled: false };
  await user.save();
  await logActivity(req, 'security', 'User', user._id, 'Disabled two-step verification');
  res.json({ message: 'Two-step verification is off' });
}));

// Notification preferences and language
router.put('/preferences', asyncHandler(async (req, res) => {
  const update = {};
  if (req.body.notificationPrefs && typeof req.body.notificationPrefs === 'object') {
    ['messages', 'documents', 'tasks', 'appointments', 'cases', 'programs'].forEach((k) => {
      if (typeof req.body.notificationPrefs[k] === 'boolean') update[`notificationPrefs.${k}`] = req.body.notificationPrefs[k];
    });
  }
  if (['en', 'fa', 'ps'].includes(req.body.preferredLanguage)) update.preferredLanguage = req.body.preferredLanguage;
  const user = await User.findByIdAndUpdate(req.user._id, update, { returnDocument: 'after', runValidators: true });
  res.json(user);
}));

module.exports = router;
