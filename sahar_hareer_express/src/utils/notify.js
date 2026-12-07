const { Notification, User } = require('../models');

// Creates in-app notifications, respecting each user's notification preferences.
async function notify(orgId, recipientIds, { title, message, category = 'system', link }) {
  try {
    const ids = [...new Set((recipientIds || []).filter(Boolean).map(String))];
    if (!ids.length) return;
    const users = await User.find({ _id: { $in: ids }, organization: orgId, isActive: true }).select('notificationPrefs');
    const docs = users
      .filter((u) => category === 'system' || category === 'clients' || u.notificationPrefs?.[category] !== false)
      .map((u) => ({ organization: orgId, recipient: u._id, title, message, category, link }));
    if (docs.length) await Notification.insertMany(docs);
  } catch (e) {
    console.warn('Notification failed:', e.message);
  }
}

async function adminsOf(orgId) {
  return User.find({ organization: orgId, role: 'admin', isActive: true }).distinct('_id');
}

// The portal user account for a client (if they have one)
async function clientUserId(orgId, clientId) {
  const u = await User.findOne({ organization: orgId, role: 'client', client: clientId, isActive: true }).select('_id');
  return u?._id;
}

module.exports = { notify, adminsOf, clientUserId };
