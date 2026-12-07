const { Activity } = require('../models');

// Writes an entry to the audit log. Never stores passwords, tokens or file contents.
async function logActivity(req, action, entity, entityId, message, user) {
  try {
    const u = user || req.user;
    await Activity.create({
      organization: u?.organization || req.orgId,
      user: u?._id,
      userName: u?.name,
      userRole: u?.role,
      action,
      entity,
      entityId,
      message,
      ip: req.ip,
    });
  } catch (e) {
    console.warn('Activity log failed:', e.message);
  }
}

module.exports = { logActivity };
