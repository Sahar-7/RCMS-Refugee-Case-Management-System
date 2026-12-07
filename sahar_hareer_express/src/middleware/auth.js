const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { User, Session } = require('../models');

// In production (Netlify) a real JWT_SECRET of at least 16 characters is required.
// The development fallback is only used when running locally.
const isDeployed = () => !!(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NODE_ENV === 'production');
const secret = () => {
  const s = process.env.JWT_SECRET;
  if (s && s.length >= 16) return s;
  if (isDeployed()) {
    const err = new Error('Server is not configured: JWT_SECRET is missing or too short.');
    err.status = 503;
    throw err;
  }
  return 'dev-only-secret-change-me';
};
const SESSION_HOURS = 8;

// Creates a revocable session and returns a signed JWT that references it
async function createSession(user, req) {
  const jti = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3600 * 1000);
  await Session.create({
    user: user._id,
    organization: user.organization,
    jti,
    expiresAt,
    userAgent: String(req.headers['user-agent'] || '').slice(0, 200),
    ip: req.ip,
  });
  return jwt.sign({ sub: String(user._id), org: String(user.organization), role: user.role, jti }, secret(), {
    expiresIn: `${SESSION_HOURS}h`,
  });
}

// Short-lived token proving the password step passed (used before the MFA code)
const signMfaToken = (user) => jwt.sign({ sub: String(user._id), purpose: 'mfa' }, secret(), { expiresIn: '5m' });
function verifyMfaToken(token) {
  const p = jwt.verify(token, secret());
  if (p.purpose !== 'mfa') throw new Error('Invalid token');
  return p;
}

// Verifies the token, the session (not revoked) and the user (active, same org)
async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Please sign in to continue.' });
    const payload = jwt.verify(token, secret());
    if (!payload.jti) throw new Error('bad token');
    const session = await Session.findOne({ jti: payload.jti, revokedAt: null, expiresAt: { $gt: new Date() } });
    if (!session) return res.status(401).json({ error: 'Your session has ended. Please sign in again.' });
    const user = await User.findById(payload.sub);
    if (!user || !user.isActive || String(user.organization) !== payload.org) {
      return res.status(401).json({ error: 'Account not found or disabled.' });
    }
    if (user.passwordChangedAt && user.passwordChangedAt.getTime() / 1000 > payload.iat + 1) {
      return res.status(401).json({ error: 'Your password was changed. Please sign in again.' });
    }
    req.user = user;
    req.orgId = user.organization;
    req.session = session;
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }
}

// Role-based access control: requireRole('admin', 'caseworker')
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ error: 'You do not have permission to do this.' });
  }
  return next();
};

const requireStaff = requireRole('admin', 'caseworker', 'viewer');
const canEdit = requireRole('admin', 'caseworker');
const requireClient = requireRole('client');

// Fine-grained permission (admins always pass)
const requirePermission = (perm) => (req, res, next) => {
  if (req.user?.role === 'admin' || req.user?.permissions?.includes(perm)) return next();
  return res.status(403).json({ error: 'You do not have permission to do this.' });
};

module.exports = {
  isDeployed,
  createSession, signMfaToken, verifyMfaToken, requireAuth, requireRole, requireStaff, canEdit, requireClient, requirePermission,
};
