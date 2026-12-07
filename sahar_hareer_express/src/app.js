const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const connectDB = require('./db');
const {
  User, Program, Organization, Client, Case,
} = require('./models');
const { seedDatabase } = require('./seed');
const sanitize = require('./middleware/sanitize');
const { asyncHandler, notFound, errorHandler } = require('./middleware/errors');

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

// ---------- Security headers ----------
app.use(helmet());

// ---------- CORS: only trusted frontend origins ----------
// CORS_ORIGIN is a comma-separated list. The default allows the Vue dev server
// (npm run serve on http://localhost:8080) on any computer.
// Local development frontends (npm run serve, any port on this computer) are always trusted.
const allowed = (process.env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter((s) => s && s !== '*');
const localDev = /^http:\/\/(localhost|127\.0\.0\.1):\d{2,5}$/;
app.use(cors({
  origin(origin, cb) {
    if (!origin || localDev.test(origin) || allowed.includes(origin)) return cb(null, true); // no origin = curl / server-to-server
    return cb(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  exposedHeaders: ['Content-Disposition'],
  maxAge: 600,
}));

// ---------- Body parsing with size limits + NoSQL-injection sanitizing ----------
app.use(express.json({ limit: '200kb' }));
app.use(sanitize);
if (process.env.NODE_ENV !== 'test') app.use(morgan(':method :url :status :response-time ms')); // no bodies/tokens logged

// ---------- General API rate limit ----------
app.use('/api', rateLimit({ windowMs: 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false }));
app.use('/.netlify/functions/api', rateLimit({ windowMs: 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false }));
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Please wait 15 minutes.' },
});

// ---------- Database connection (+ first-run sample data) ----------
// On the very first request against an empty database the synthetic sample data is
// loaded automatically, so a fresh deployment works without running `npm run seed`.
// Set AUTO_SEED=false to turn this off.
// Safety rules: sample data is never loaded over real data. It only runs when the
// database has no organizations at all, or when the ONLY organizations present are the
// sample ones from an interrupted seeding run. If any finished or non-sample
// organization exists, nothing is changed.
const SAMPLE_SLUGS = ['harbor-light', 'northern-valley'];
let seedCheck = null;
async function shouldSeed() {
  const total = await Organization.countDocuments({});
  if (total === 0) return true;
  const finished = await Organization.exists({ seedComplete: { $ne: false } });
  if (finished) return false;
  const nonSample = await Organization.exists({ slug: { $nin: SAMPLE_SLUGS } });
  return !nonSample; // only half-loaded sample data present -> safe to reload it
}
function ensureSeeded() {
  if (process.env.AUTO_SEED === 'false') return Promise.resolve();
  if (!seedCheck) {
    seedCheck = shouldSeed()
      .then((yes) => (yes ? seedDatabase({ reset: true }) : null))
      .catch((err) => { seedCheck = null; throw err; });
  }
  return seedCheck;
}
// Health check (runs before the database middleware). Reports database status in plain terms,
// never the connection string or credentials.
function describeDbError(err) {
  const m = String(err?.message || err || '');
  if (/MONGODB_URI/.test(m)) return 'MONGODB_URI environment variable is missing';
  if (/auth|Authentication failed/i.test(m)) return 'MongoDB rejected the username or password in MONGODB_URI';
  if (/ENOTFOUND|querySrv|Invalid scheme|URI/i.test(m)) return 'MONGODB_URI looks malformed (check the cluster address)';
  if (/whitelist|IP|Server selection timed out|ECONNREFUSED|timed out/i.test(m)) return 'Cannot reach MongoDB Atlas (check Network Access allows 0.0.0.0/0)';
  return `${err?.name || 'Error'}: ${m.replace(/mongodb(\+srv)?:\/\/[^\s]+/g, '[uri]').slice(0, 160)}`;
}
app.get(['/api/health', '/.netlify/functions/api/health'], async (req, res) => {
  const jwtOk = !!(process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16);
  const out = { status: 'ok', time: new Date().toISOString(), database: 'unknown', jwtSecret: jwtOk ? 'configured' : 'missing or too short' };
  if (!jwtOk) out.status = 'degraded';
  try {
    await connectDB();
    out.database = 'connected';
    out.dbName = process.env.DB_NAME ? 'set' : 'default (rcms)';
    try { await ensureSeeded(); out.sampleData = 'ready'; } catch (e) { out.sampleData = `failed – ${describeDbError(e)}`; out.status = 'degraded'; }
  } catch (e) {
    out.status = 'degraded';
    out.database = describeDbError(e);
  }
  res.status(out.status === 'ok' ? 200 : 503).json(out);
});

app.use(asyncHandler(async (req, res, next) => {
  await connectDB();
  await ensureSeeded();
  next();
}));

const api = express.Router();

// GET /api -> PUBLIC. Returns safe, non-sensitive information from MongoDB only
// (service info, record counts and the public program catalogue). No client data.
api.get('/', asyncHandler(async (req, res) => {
  const [orgs, clients, cases, staff, programs] = await Promise.all([
    Organization.find({ isActive: true }).select('name officeHours -_id').lean(),
    Client.estimatedDocumentCount(),
    Case.estimatedDocumentCount(),
    User.countDocuments({ role: { $in: ['admin', 'caseworker'] } }),
    Program.find({ status: { $in: ['Active', 'Planned'] } })
      .select('programCode name category description deliveryMethod schedule capacity startDate endDate status -_id').sort('name').lean(),
  ]);
  res.json({
    name: 'RCMS – Refugee Case Management System API',
    version: '2.0.0',
    status: 'ok',
    documentation: 'All client, case, document and message endpoints require authentication.',
    organizations: orgs,
    statistics: { clients, cases, staff, programs: programs.length },
    programs,
    note: 'All records in this demonstration database are fictional.',
  });
}));

api.use('/auth', authLimiter, require('./routes/auth'));
api.use('/clients', require('./routes/clients'));
api.use('/households', require('./routes/households'));
api.use('/cases', require('./routes/cases'));
api.use('/programs', require('./routes/programs'));
api.use('/enrollments', require('./routes/enrollments'));
api.use('/tasks', require('./routes/tasks'));
api.use('/appointments', require('./routes/appointments'));
api.use('/conversations', require('./routes/conversations'));
api.use('/messages', require('./routes/messages'));
api.use('/documents', require('./routes/documents'));
api.use('/referrals', require('./routes/referrals'));
api.use('/notifications', require('./routes/notifications'));
api.use('/reports', require('./routes/reports'));
api.use('/stats', (req, res, next) => { req.url = '/overview'; next(); }, require('./routes/reports')); // backwards compatible
api.use('/users', require('./routes/users'));
api.use('/activity', require('./routes/activity'));
api.use('/audit-logs', require('./routes/activity'));
api.use('/organization', require('./routes/organization'));
api.use('/portal', require('./routes/portal'));

// Same API works locally (/api) and on Netlify (/.netlify/functions/api)
app.use('/api', api);
app.use('/.netlify/functions/api', api);

app.get('/', (req, res) => res.json({ message: 'RCMS API is running. See /api' }));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
