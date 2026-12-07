export default {
  langName: 'English',
  nav: { home: 'Home', case: 'My case', programs: 'Programs', tasks: 'My tasks', appointments: 'Appointments', documents: 'Documents', messages: 'Messages', notifications: 'Notifications', profile: 'Profile', signOut: 'Sign out', more: 'More' },
  common: {
    loading: 'Loading…', retry: 'Try again', error: 'Something went wrong', save: 'Save', saving: 'Saving…', cancel: 'Cancel', send: 'Send', sending: 'Sending…', close: 'Close',
    due: 'Due {date}', overdue: 'Overdue', upload: 'Upload', uploading: 'Uploading…', download: 'Download', viewAll: 'View all', optional: 'optional', back: 'Back',
  },
  home: {
    welcome: 'Welcome, {name}', subtitle: 'Here is what is happening with your services.', nextTitle: 'What to do next', nextEmpty: "You're all set! There is nothing you need to do right now.",
    caseworker: 'Your caseworker', message: 'Send a message', upcoming: 'Upcoming appointments', noAppointments: 'No upcoming appointments.', programs: 'My programs',
    updates: 'Latest updates', noUpdates: 'No updates yet.', tasks: 'Tasks to do', documents: 'Documents needed', unread: 'New messages', appointments: 'Appointments',
    stepDocument: 'Upload: {title}', stepTask: 'Do: {title}', stepAppointment: 'Go to: {title}', noCaseworker: 'A caseworker will be assigned to you soon.',
  },
  case: {
    title: 'My case', intro: 'This page shows how your caseworker is helping you. It does not show any decision about your immigration status.',
    started: 'Started {date}', followUp: 'Next follow-up: {date}', todo: 'What we need from you', updates: 'Updates from your caseworker', progress: 'Progress',
    referrals: 'Services we connected you with', noCases: 'You do not have any open cases.', closed: 'Completed cases', nothingNeeded: 'Nothing needed from you right now.',
  },
  stage: { Intake: 'Getting started', 'In Progress': 'We are working on it', 'Awaiting Documents': 'Waiting for documents', Resolved: 'Completed' },
  caseType: { Housing: 'Housing', Employment: 'Jobs', Legal: 'Legal help referral', Medical: 'Health care', Education: 'Education', Benefits: 'Benefits' },
  programs: {
    title: 'My programs', enrolled: 'Joined {date}', coordinator: 'Coordinator', schedule: 'Schedule', where: 'Where', progress: 'Progress', attendance: 'Attendance',
    sessions: 'Next sessions', tasks: 'Tasks for this program', empty: 'You are not in any programs yet. Ask your caseworker about programs that can help you.',
  },
  enrollment: { Active: 'Active', Pending: 'Waiting for approval', Waitlisted: 'On the waiting list', Completed: 'Completed', Withdrawn: 'Stopped' },
  tasks: {
    title: 'My tasks', intro: 'Things your caseworker asked you to do.', markDone: 'I did this', confirmTitle: 'Did you finish this task?', note: 'Add a note for your caseworker',
    todo: 'To do', submitted: 'Waiting for your caseworker to check', done: 'Done', empty: 'No tasks right now. Great job!', uploadHint: 'Need to send a file? Go to Documents.', markedDone: 'Thank you! Your caseworker was told.',
  },
  appointments: {
    title: 'My appointments', upcoming: 'Upcoming', past: 'Past', join: 'Join video call', confirm: 'Confirm I will come', confirmed: 'You confirmed this appointment',
    change: 'Change or cancel', requestTitle: 'Request a change', reschedule: 'Change the time', cancel: 'Cancel the appointment', reason: 'Reason', preferred: 'When is better for you?',
    sendRequest: 'Send request', requestSent: 'Your request was sent. Your caseworker will reply.', pending: 'Change request sent – waiting for reply', interpreter: 'An interpreter will be there',
    with: 'With {name}', empty: 'No appointments here.', phone: 'Phone call',
  },
  apptStatus: { Scheduled: 'Scheduled', Confirmed: 'Confirmed', Completed: 'Completed', 'No-show': 'Missed', Cancelled: 'Cancelled' },
  documents: {
    title: 'My documents', intro: 'Upload documents your caseworker asks for. Only you and your caseworker can see them.', needed: 'Needed from you', all: 'All my documents',
    note: 'Note from your caseworker', choose: 'Choose a file', hint: 'PDF, JPG or PNG, up to 4 MB', shareNew: 'Share another document', docTitle: 'What is this document?',
    uploaded: 'Uploaded! Your caseworker will check it.', empty: 'No documents yet.', noneNeeded: 'No documents are needed right now.', versions: '{n} file(s) sent',
  },
  docStatus: { Requested: 'Please upload', Submitted: 'Sent – waiting for review', 'Under Review': 'Being checked', Approved: 'Accepted', Rejected: 'Not accepted', 'Resubmission Required': 'Please upload again', Expired: 'Expired' },
  messages: {
    title: 'Contact my caseworker', notEmergency: 'Messages are not for emergencies.', newMessage: 'New message', subject: 'Subject', write: 'Write your message…',
    empty: 'No messages yet. Send your first message to your caseworker.', officeHours: 'Office hours', you: 'You', choose: 'Choose a conversation', start: 'Start conversation', replyTime: 'Your caseworker usually replies within 1–2 working days.',
  },
  notifications: { title: 'Notifications', markAll: 'Mark all as read', empty: "You're all caught up." },
  profile: {
    title: 'My profile', clientId: 'Client ID', contact: 'Contact information', phone: 'Phone', email: 'Email', address: 'Address', city: 'City',
    emergency: 'Emergency contact', name: 'Name', relationship: 'Relationship', language: 'Language', languageHint: 'The portal will be shown in this language.',
    privacy: 'Privacy and consent', privacyNotice: 'Privacy notice', consentPrivacy: 'I have read the privacy notice',
    consentSharing: 'You may share my information with partner organizations when it is needed for my services',
    consentAi: 'My caseworker may use AI tools to summarize my case (my name and contact details are never shared with the AI)',
    saved: 'Your changes were saved.', password: 'Change password', currentPassword: 'Current password', newPassword: 'New password', passwordHint: 'At least 8 characters, with letters and numbers.', passwordChanged: 'Password changed.',
  },
};
