export const STAGES = ['Intake', 'In Progress', 'Awaiting Documents', 'Resolved'];
export const CASE_TYPES = ['Housing', 'Employment', 'Legal', 'Medical', 'Education', 'Benefits'];
export const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
export const CLIENT_STATUSES = ['Active', 'On Hold', 'Closed', 'Archived'];
export const CATEGORIES = ['Refugee', 'Asylee', 'SIV', 'Humanitarian Parolee', 'TPS'];
export const RELATIONSHIPS = ['Head', 'Spouse', 'Child', 'Parent', 'Sibling', 'Other relative', 'Other'];
export const APPT_TYPES = ['Intake', 'Follow-up', 'Home Visit', 'Medical', 'Legal', 'Employment', 'Program'];
export const APPT_STATUSES = ['Scheduled', 'Confirmed', 'Completed', 'No-show', 'Cancelled'];
export const APPT_MODES = ['In person', 'Virtual', 'Phone'];
export const NOTE_CATEGORIES = ['General', 'Phone Call', 'Home Visit', 'Office Visit', 'Referral'];
export const LANGUAGES = ['Arabic', 'Dari', 'English', 'Farsi', 'French', 'Kinyarwanda', 'Pashto', 'Somali', 'Spanish', 'Swahili', 'Ukrainian'];
export const PROGRAM_CATEGORIES = ['Employment', 'Language', 'Housing', 'Health', 'Education', 'Transportation', 'Financial', 'Orientation', 'Youth & Family'];
export const PROGRAM_STATUSES = ['Planned', 'Active', 'Paused', 'Completed'];
export const ENROLLMENT_STATUSES = ['Pending', 'Active', 'Completed', 'Withdrawn', 'Waitlisted'];
export const TASK_STATUSES = ['Open', 'Submitted', 'Completed', 'Cancelled'];
export const DOC_STATUSES = ['Requested', 'Submitted', 'Under Review', 'Approved', 'Rejected', 'Resubmission Required', 'Expired'];
export const DOC_TYPES = ['Identity', 'Immigration', 'Proof of Address', 'Income', 'Medical', 'Education', 'Employment', 'Other'];
export const REFERRAL_CATEGORIES = ['Housing', 'Healthcare', 'Employment', 'Education', 'Legal assistance', 'Transportation', 'Food assistance', 'Community services'];
export const REFERRAL_STATUSES = ['Pending', 'Sent', 'Accepted', 'Completed', 'Declined', 'Closed'];
export const PERMISSIONS = [
  { key: 'reports.export', label: 'Export reports' },
  { key: 'programs.manage', label: 'Manage programs' },
  { key: 'documents.review', label: 'Review documents' },
  { key: 'referrals.manage', label: 'Manage referrals' },
];

export const TYPE_ICONS = { Housing: '🏠', Employment: '💼', Legal: '⚖️', Medical: '🩺', Education: '🎓', Benefits: '📋' };
export const PROGRAM_ICONS = { Employment: '💼', Language: '🗣️', Housing: '🏠', Health: '🩺', Education: '🎓', Transportation: '🚌', Financial: '💵', Orientation: '🧭', 'Youth & Family': '👨‍👩‍👧' };
