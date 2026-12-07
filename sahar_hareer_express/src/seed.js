/* Synthetic (fictional) sample data for RCMS. Used by `npm run seed` and by the automatic
   first-run seeding in src/app.js. No real people or real case information. */
const bcrypt = require('bcryptjs');
const {
  Organization, User, Session, Household, Client, Case, Note, Program, Enrollment, Task, Appointment,
  Conversation, Message, Document, DocumentFile, Referral, Notification, Activity,
} = require('./models');

const DAY = 86400000;
const now = Date.now();
const ago = (n) => new Date(now - n * DAY);
const ahead = (n) => new Date(now + n * DAY);
const at = (d, h, m = 0) => { const x = new Date(d); x.setHours(h, m, 0, 0); return x; };

// Tiny but valid PDF so document downloads work in the demo
function samplePdf(title) {
  const text = `(${title.replace(/[()\\]/g, '')} - fictional sample document)`;
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    null,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  const stream = `BT /F1 16 Tf 72 700 Td ${text} Tj ET`;
  objs[3] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  let out = '%PDF-1.4\n';
  const offsets = [];
  objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out);
}

async function seedDatabase({ reset = true, log = console.log } = {}) {
  if (reset) {
    log('Clearing old data...');
    await Promise.all([Organization, User, Session, Household, Client, Case, Note, Program, Enrollment, Task, Appointment,
      Conversation, Message, Document, DocumentFile, Referral, Notification, Activity].map((M) => M.deleteMany({})));
  }

  // ---------------- Organizations ----------------
  const [org, org2] = await Organization.create([
    {
      seedComplete: false,
      name: 'Harbor Light Resettlement Services', slug: 'harbor-light', address: '120 Harbor Street, New Haven, CT 06510',
      phone: '(203) 555-0100', email: 'info@harborlight.example.org',
      privacyNotice: 'Harbor Light collects only the information needed to coordinate your services. Your records are visible only to you, your assigned caseworker and authorized staff. We do not share your information with other organizations without your consent, except when required by law. You can ask to see or correct your information at any time.',
      settings: { aiEnabled: true, defaultLanguage: 'en', documentRetentionYears: 7, requireStaffMfa: false },
    },
    // Second organization exists to demonstrate data isolation between organizations
    { seedComplete: false, name: 'Northern Valley Refugee Alliance', slug: 'northern-valley', phone: '(860) 555-0199', email: 'hello@nvra.example.org' },
  ]);
  const O = org._id;

  // ---------------- Staff and portal accounts (demo password: Demo@2026) ----------------
  const pw = 'Demo@2026';
  const pwHash = await bcrypt.hash(pw, 11); // hashed once; insertMany stores it as-is (faster first-run seeding)
  const staffDefs = [
    { key: 'admin', name: 'Sahar Hareer', email: 'admin@rcms.org', role: 'admin', title: 'Program Director', phone: '(203) 555-0101', languages: ['English', 'Dari', 'Pashto'], permissions: ['reports.export', 'programs.manage', 'documents.review', 'referrals.manage'] },
    { key: 'maryam', name: 'Maryam Noori', email: 'maryam@rcms.org', role: 'caseworker', title: 'Senior Caseworker', phone: '(203) 555-0102', languages: ['English', 'Dari', 'Farsi'], permissions: ['reports.export', 'programs.manage'] },
    { key: 'daniel', name: 'Daniel Okafor', email: 'daniel@rcms.org', role: 'caseworker', title: 'Caseworker', phone: '(203) 555-0103', languages: ['English', 'French', 'Swahili'] },
    { key: 'sofia', name: 'Sofia Haddad', email: 'sofia@rcms.org', role: 'caseworker', title: 'Employment Specialist', phone: '(203) 555-0104', languages: ['English', 'Arabic', 'Spanish'], permissions: ['programs.manage'] },
    { key: 'viewer', name: 'Guest Viewer', email: 'viewer@rcms.org', role: 'viewer', title: 'Board Member (read-only)', languages: ['English'] },
  ];
  const staffDocs = await User.insertMany(staffDefs.map(({ key, ...u }) => ({ ...u, organization: O, password: pwHash, lastLogin: ago(Math.random() * 3) })));
  const staff = Object.fromEntries(staffDefs.map((u, i) => [u.key, staffDocs[i]]));
  const { admin, maryam, daniel, sofia } = staff;

  // ---------------- Households ----------------
  const hhData = [
    ['Rahimi Household', 'Apartment', 1650, 210, maryam, 5, '45 Elm St'], ['Karimi Household', 'Apartment', 1200, 95, maryam, 3, '12 Chapel St'],
    ['Mukendi Household', 'House', 1900, 400, daniel, 6, '88 Ferry St'], ['Diallo Household', 'Shared', 650, 45, daniel, 1, '301 Crown St'],
    ['Al-Hassan Household', 'Apartment', 1550, 520, sofia, 4, '17 Grand Ave'], ['Sultani Household', 'Apartment', 1400, 330, maryam, 7, '9 Lombard St'],
    ['Warsame Household', 'Temporary', 0, 30, daniel, 1, '22 Orange St'], ['Petrenko Household', 'Apartment', 1300, 610, admin, 2, '4 Main St, Branford'],
    ['Mendoza Household', 'Apartment', 1250, 75, sofia, 3, '61 Quinnipiac Ave'], ['Stanikzai Household', 'House', 1800, 260, admin, 6, '73 Campbell Ave'],
    ['Khalil Household', 'Apartment', 1350, 120, sofia, 3, '28 Howard Ave'], ['Uwimana Household', 'Temporary', 0, 16, daniel, 1, '5 College St'],
  ];
  const households = await Household.insertMany(hhData.map(([name, housingType, rent, days, w, size, street], i) => ({
    organization: O, householdNumber: `HH-${String(i + 1).padStart(4, '0')}`, name, housingType, monthlyRent: rent || undefined,
    arrivalDate: ago(days), assignedTo: w._id, size, address: { street, city: street.includes('Branford') ? 'Branford' : 'New Haven', state: 'CT' },
  })));
  const H = Object.fromEntries(households.map((h) => [h.name.split(' ')[0], h]));

  // ---------------- Clients (all fictional) ----------------
  const cd = [
    // first, last, dob, gender, country, language, interp, hh size, arrived(days ago), category, worker, household, relationship, vulnerabilities, aiConsent
    ['Ahmad', 'Rahimi', '1988-03-14', 'Male', 'Afghanistan', 'Dari', true, 5, 210, 'SIV', maryam, 'Rahimi', 'Head', ['Single income household'], true],
    ['Soraya', 'Rahimi', '1991-08-02', 'Female', 'Afghanistan', 'Dari', true, 5, 210, 'SIV', maryam, 'Rahimi', 'Spouse', [], true],
    ['Zahra', 'Karimi', '1995-07-02', 'Female', 'Afghanistan', 'Pashto', true, 3, 95, 'Humanitarian Parolee', maryam, 'Karimi', 'Head', ['Single parent'], false],
    ['Joseph', 'Mukendi', '1979-11-21', 'Male', 'DR Congo', 'Swahili', true, 6, 400, 'Refugee', daniel, 'Mukendi', 'Head', ['Chronic medical condition'], true],
    ['Esther', 'Mukendi', '1983-02-11', 'Female', 'DR Congo', 'Swahili', true, 6, 400, 'Refugee', daniel, 'Mukendi', 'Spouse', [], true],
    ['Amina', 'Diallo', '2001-01-30', 'Female', 'Guinea', 'French', false, 1, 45, 'Asylee', daniel, 'Diallo', 'Head', [], true],
    ['Omar', 'Al-Hassan', '1984-05-09', 'Male', 'Syria', 'Arabic', true, 4, 520, 'Refugee', sofia, 'Al-Hassan', 'Head', [], true],
    ['Carlos', 'Mendoza', '1990-12-03', 'Male', 'Venezuela', 'Spanish', false, 3, 75, 'TPS', sofia, 'Mendoza', 'Head', [], false],
    ['Fatima', 'Sultani', '1975-02-25', 'Female', 'Afghanistan', 'Dari', true, 7, 330, 'SIV', maryam, 'Sultani', 'Head', ['Elderly household member'], true],
    ['Abdi', 'Warsame', '1998-06-11', 'Male', 'Somalia', 'Somali', true, 1, 30, 'Refugee', daniel, 'Warsame', 'Head', [], true],
    ['Nadia', 'Petrenko', '1987-04-19', 'Female', 'Ukraine', 'Ukrainian', true, 2, 610, 'Humanitarian Parolee', admin, 'Petrenko', 'Head', [], true],
    ['Hassan', 'Ebrahimi', '1969-10-08', 'Male', 'Iran', 'Farsi', true, 2, 780, 'Asylee', maryam, null, 'Head', ['Chronic medical condition'], false],
    ['Grace', 'Uwimana', '2003-08-27', 'Female', 'Rwanda', 'Kinyarwanda', true, 1, 14, 'Refugee', daniel, 'Uwimana', 'Head', ['Youth (18-24)'], true],
    ['Mohammad', 'Stanikzai', '1983-01-05', 'Male', 'Afghanistan', 'Pashto', true, 6, 260, 'SIV', admin, 'Stanikzai', 'Head', [], true],
    ['Rania', 'Khalil', '1996-03-23', 'Female', 'Iraq', 'Arabic', false, 3, 120, 'SIV', sofia, 'Khalil', 'Head', [], true],
    ['Layla', 'Haddad', '1992-09-17', 'Female', 'Syria', 'Arabic', false, 2, 160, 'Refugee', sofia, null, 'Head', [], true],
  ];
  const year = new Date().getFullYear();
  const clients = await Client.insertMany(cd.map(([first, last, dob, gender, country, lang, interp, hh, days, cat, worker, house, rel, vuln, ai], i) => ({
      caseNumber: `RC-${year}-${String(i + 1).padStart(4, '0')}`,
      organization: O, firstName: first, lastName: last, dateOfBirth: new Date(dob), gender, countryOfOrigin: country, primaryLanguage: lang,
      needsInterpreter: interp, householdSize: hh, arrivalDate: ago(days), registrationDate: ago(Math.max(days - 3, 1)), immigrationCategory: cat,
      assignedTo: worker._id, household: house ? H[house]._id : undefined, relationshipToHead: rel, vulnerabilities: vuln,
      status: days > 700 ? 'Closed' : days > 580 ? 'On Hold' : 'Active',
      contact: {
        phone: `(203) 555-01${String(i + 20)}`, email: `${first.toLowerCase()}.${last.toLowerCase().replace(/[^a-z]/g, '')}@example.com`,
        address: hhData.find((h) => h[0].startsWith(house || '#'))?.[6] || `${100 + i * 7} Sample Street`, city: 'New Haven', state: 'CT',
      },
      emergencyContact: { name: `${['Hamid', 'Nasrin', 'Pierre', 'Leila', 'Yusuf'][i % 5]} ${last}`, relationship: 'Relative', phone: `(203) 555-02${String(i + 10)}` },
      consent: { privacyNoticeAccepted: true, dataSharingConsent: true, aiProcessingConsent: ai, consentDate: ago(Math.max(days - 3, 1)) },
  })));
  const C = Object.fromEntries(clients.map((c) => [`${c.firstName}`, c]));
  await Household.bulkWrite(households.map((h) => {
    const head = clients.find((c) => String(c.household) === String(h._id) && c.relationshipToHead === 'Head');
    return { updateOne: { filter: { _id: h._id }, update: { primaryContact: head?._id } } };
  }));

  // Portal accounts for some clients
  const portalDefs = [['Ahmad', 'client@rcms.org', 'en'], ['Zahra', 'zahra@example.com', 'ps'], ['Amina', 'amina@example.com', 'en'], ['Omar', 'omar@example.com', 'en'], ['Mohammad', 'mohammad@example.com', 'ps'], ['Grace', 'grace@example.com', 'en']];
  const portalDocs = await User.insertMany(portalDefs.map(([key, email, lang]) => ({
    organization: O, name: C[key].fullName, email, password: pwHash, role: 'client', client: C[key]._id, preferredLanguage: lang,
  })));
  const clientUsers = Object.fromEntries(portalDefs.map(([key], i) => [key, portalDocs[i]]));

  // ---------------- Programs ----------------
  const pd = [
    ['EMP-101', 'Employment Assistance', 'Employment', 'Job readiness coaching, resume writing, interview practice and job placement support.', 'Work-authorized adults 18+', 25, sofia, 'Hybrid', 'Harbor Light Office, Room 2', 'Mon & Wed, 10 AM – 12 PM', false],
    ['LAN-102', 'English Language Learning (ESL)', 'Language', 'Evening English classes from beginner to intermediate level, with childcare provided.', 'All adult clients', 30, maryam, 'In person', 'Community Learning Center', 'Tue & Thu, 6 – 8 PM', false],
    ['HOU-103', 'Housing Assistance', 'Housing', 'Help finding safe, affordable housing, understanding leases and applying for rental assistance.', 'Households in temporary or unstable housing', 15, maryam, 'In person', 'Harbor Light Office', 'By appointment', true],
    ['HEA-104', 'Healthcare Navigation', 'Health', 'Help enrolling in health insurance, finding doctors and understanding appointments. (This program does not give medical advice.)', 'All clients', 20, daniel, 'In person', 'Harbor Light Office', 'By appointment', false],
    ['EDU-105', 'Education Support', 'Education', 'School enrollment for children, college applications and credential evaluation for adults.', 'Families with school-age children; adults pursuing education', 20, daniel, 'Hybrid', 'Harbor Light Office / Online', 'Fridays, 1 – 3 PM', false],
    ['TRA-106', 'Transportation Assistance', 'Transportation', 'Bus passes, transit orientation and driver\'s license preparation.', 'Clients in their first year', 40, sofia, 'In person', 'Harbor Light Office', 'Weekdays', false],
    ['FIN-107', 'Financial Literacy', 'Financial', 'Six-week course on budgeting, banking, credit and avoiding scams.', 'All adult clients', 18, admin, 'Virtual', 'Online (video call)', 'Saturdays, 11 AM – 12:30 PM', false],
    ['ORI-108', 'Cultural Orientation', 'Orientation', 'Four sessions on daily life in the U.S.: transportation, school, health care, rights and responsibilities.', 'New arrivals (first 90 days)', 25, daniel, 'In person', 'Harbor Light Office, Room B', 'Weekly, Wednesdays 1 PM', false],
    ['YOU-109', 'Youth and Family Support', 'Youth & Family', 'After-school mentoring, parenting workshops and family activities.', 'Families with children under 18', 20, maryam, 'In person', 'Community Learning Center', 'Saturdays, 10 AM', true],
  ];
  const programs = await Program.insertMany(pd.map(([code, name, category, description, eligibility, capacity, coord, deliveryMethod, location, schedule, approval], i) => ({
    organization: O, programCode: code, name, category, description, eligibility, capacity, coordinator: coord._id, deliveryMethod, location, schedule,
    requiresApproval: approval, status: i === 8 ? 'Planned' : 'Active', startDate: i === 8 ? ahead(20) : ago(200 - i * 10), endDate: ahead(160 + i * 5),
    sessions: [1, 2, 3, 4].map((w) => ({ title: `${name.split(' ')[0]} session ${w}`, date: at(ahead(w * 7 - 5 + (i % 3)), 10 + (i % 6)), location })),
  })));
  const P = Object.fromEntries(programs.map((p) => [p.programCode.slice(0, 3), p]));
  await Program.create({ organization: org2._id, programCode: 'NV-001', name: 'Northern Valley Job Club', category: 'Employment', capacity: 10, status: 'Active' });

  // ---------------- Enrollments with attendance ----------------
  const att = (n, missed = []) => Array.from({ length: n }, (_, k) => ({ date: ago((n - k) * 7), session: `Session ${k + 1}`, present: !missed.includes(k) }));
  const ed = [
    ['Ahmad', 'EMP', 'Active', 55, att(6, [2])], ['Ahmad', 'LAN', 'Active', 70, att(10, [4, 7])], ['Soraya', 'LAN', 'Active', 40, att(5, [1])],
    ['Ahmad', 'HOU', 'Active', 35, []], ['Zahra', 'EDU', 'Active', 50, att(3)], ['Zahra', 'LAN', 'Pending', 0, []], ['Zahra', 'YOU', 'Waitlisted', 0, []],
    ['Joseph', 'HEA', 'Active', 60, att(4)], ['Joseph', 'FIN', 'Completed', 100, att(6, [3])], ['Esther', 'LAN', 'Completed', 100, att(12, [5])],
    ['Amina', 'EMP', 'Active', 25, att(2)], ['Amina', 'TRA', 'Completed', 100, att(2)], ['Omar', 'EMP', 'Completed', 100, att(8)],
    ['Omar', 'FIN', 'Active', 50, att(3, [1])], ['Carlos', 'HOU', 'Pending', 0, []], ['Fatima', 'HOU', 'Active', 20, []], ['Fatima', 'YOU', 'Active', 45, att(4)],
    ['Abdi', 'ORI', 'Active', 50, att(2, [1])], ['Abdi', 'TRA', 'Active', 30, att(1)], ['Nadia', 'LAN', 'Completed', 100, att(12)],
    ['Nadia', 'EMP', 'Withdrawn', 30, att(3, [2])], ['Grace', 'ORI', 'Active', 25, att(1)], ['Grace', 'EDU', 'Active', 10, []],
    ['Mohammad', 'TRA', 'Active', 80, att(4)], ['Mohammad', 'EMP', 'Active', 40, att(3)], ['Rania', 'FIN', 'Active', 35, att(2)], ['Layla', 'HEA', 'Completed', 100, att(3)],
  ];
  await Enrollment.insertMany(ed.map(([c, p, status, progress, attendance]) => ({
    organization: O, client: C[c]._id, program: P[p]._id, status, progress, attendance, enrolledAt: ago(30 + attendance.length * 7),
    approvedBy: status !== 'Pending' ? admin._id : undefined, completionDate: status === 'Completed' ? ago(10 + Math.random() * 60) : undefined,
  })));

  // ---------------- Cases (with checklist, status history and client-visible updates) ----------------
  const t = (title, due, done = false) => ({ title, dueDate: due, done });
  const hist = (opened, stages, who) => stages.map((s, i) => ({ from: i ? stages[i - 1] : null, to: s, by: who._id, byName: who.name, at: new Date(opened.getTime() + i * 6 * DAY) }));
  const upd = (who, d, message) => ({ message, by: who._id, byName: who.name, at: ago(d) });
  const caseData = [
    { title: 'Secure long-term rental housing', client: C.Ahmad, type: 'Housing', priority: 'High', stage: 'In Progress', openedAt: ago(40), dueDate: ahead(10), followUpDate: ahead(2), assignedTo: maryam, description: 'Family of five in temporary housing; lease ends next month. Budget about $1,700/month.', tasks: [t('Collect income documents', ago(30), true), t('Submit 3 rental applications', ago(5)), t('Apply for security deposit assistance', ahead(4))], stages: ['Intake', 'In Progress'], updates: [upd(maryam, 20, 'We received your income documents. Thank you!'), upd(maryam, 4, 'We found an apartment on Elm Street for you to visit. Please check your appointments.')] },
    { title: 'Employment readiness and job placement', client: C.Ahmad, type: 'Employment', priority: 'Medium', stage: 'Intake', openedAt: ago(6), dueDate: ahead(45), assignedTo: sofia, description: 'Former logistics coordinator; interested in warehouse supervisor roles.', tasks: [t('Build English resume', ahead(7)), t('Register with job center', ahead(14))], stages: ['Intake'], updates: [] },
    { title: 'Legal clinic referral and document support', client: C.Zahra, type: 'Legal', priority: 'Urgent', stage: 'Awaiting Documents', openedAt: ago(60), dueDate: ahead(3), assignedTo: maryam, description: 'Connected with partner legal clinic; staff help collect documents the attorney requested.', tasks: [t('Referral to legal clinic', ago(50), true), t('Collect identity documents', ago(10)), t('Translate supporting letters', ahead(2))], stages: ['Intake', 'In Progress', 'Awaiting Documents'], updates: [upd(maryam, 12, 'The legal clinic needs a copy of your identity document. Please upload it in My Documents.')], escalation: { isEscalated: true, reason: 'Document deadline in 3 days', at: ago(2), by: maryam._id } },
    { title: 'Enroll children in school', client: C.Zahra, type: 'Education', priority: 'High', stage: 'Resolved', openedAt: ago(90), dueDate: ago(60), resolvedAt: ago(66), assignedTo: maryam, description: 'Two children ages 7 and 10.', tasks: [t('Obtain immunization records', ago(80), true), t('Complete district enrollment', ago(70), true)], stages: ['Intake', 'In Progress', 'Resolved'], updates: [upd(maryam, 66, 'Your children are enrolled in school. Classes start Monday!')] },
    { title: 'Health insurance and specialist referral', client: C.Joseph, type: 'Medical', priority: 'High', stage: 'In Progress', openedAt: ago(35), dueDate: ahead(12), assignedTo: daniel, description: 'Needs specialist follow-up and medication coverage. Staff coordinate appointments only.', tasks: [t('Enroll in Medicaid', ago(25), true), t('Book specialist appointment', ago(2)), t('Arrange Swahili interpreter', ahead(5))], stages: ['Intake', 'In Progress'], updates: [upd(daniel, 6, 'Your health insurance was approved.')] },
    { title: 'SNAP and cash assistance enrollment', client: C.Joseph, type: 'Benefits', priority: 'Medium', stage: 'Resolved', openedAt: ago(380), dueDate: ago(350), resolvedAt: ago(362), assignedTo: daniel, description: 'Initial benefits enrollment after arrival.', tasks: [t('Submit SNAP application', ago(375), true), t('Attend eligibility interview', ago(365), true)], stages: ['Intake', 'In Progress', 'Resolved'], updates: [] },
    { title: 'Work authorization renewal support', client: C.Amina, type: 'Legal', priority: 'Medium', stage: 'In Progress', openedAt: ago(20), dueDate: ahead(30), assignedTo: daniel, description: 'Employment authorization expires in two months; referred to legal partner for filing.', tasks: [t('Gather renewal documents', ahead(6)), t('Get passport photos', ago(1))], stages: ['Intake', 'In Progress'], updates: [upd(daniel, 3, 'Please bring two passport photos to your next appointment.')] },
    { title: 'Find part-time employment', client: C.Amina, type: 'Employment', priority: 'Low', stage: 'Intake', openedAt: ago(4), dueDate: ahead(60), assignedTo: sofia, description: 'Interested in retail or healthcare aide work while studying.', tasks: [t('Career interest assessment', ahead(10))], stages: ['Intake'], updates: [] },
    { title: 'Vocational training – electrician certification', client: C.Omar, type: 'Education', priority: 'Medium', stage: 'In Progress', openedAt: ago(100), dueDate: ahead(80), assignedTo: sofia, description: 'Experienced electrician; pursuing U.S. licensing.', tasks: [t('Credential evaluation', ago(70), true), t('Enroll in apprenticeship program', ago(20), true), t('Schedule licensing exam', ahead(40))], stages: ['Intake', 'In Progress'], updates: [upd(sofia, 20, 'Congratulations — you were accepted into the apprenticeship program!')] },
    { title: 'Counseling service referral', client: C.Layla, type: 'Medical', priority: 'High', stage: 'Resolved', openedAt: ago(150), dueDate: ago(120), resolvedAt: ago(128), assignedTo: sofia, description: 'Client requested counseling; connected to Arabic-speaking provider.', tasks: [t('Find Arabic-speaking provider', ago(140), true), t('Confirm first session', ago(130), true)], stages: ['Intake', 'In Progress', 'Resolved'], updates: [] },
    { title: 'Apartment repair issue with landlord', client: C.Carlos, type: 'Housing', priority: 'Medium', stage: 'Awaiting Documents', openedAt: ago(15), dueDate: ago(1), assignedTo: sofia, description: 'Heating not working; landlord unresponsive. Documenting for housing code complaint.', tasks: [t('Photograph issues', ago(12), true), t('File housing code complaint', ago(3))], stages: ['Intake', 'Awaiting Documents'], updates: [] },
    { title: 'Family reunification paperwork support', client: C.Fatima, type: 'Legal', priority: 'High', stage: 'In Progress', openedAt: ago(200), dueDate: ahead(20), assignedTo: maryam, description: 'Spouse still abroad; legal partner handling petition. Staff help with documents.', tasks: [t('Referral to legal partner', ago(180), true), t('Collect evidence requested by attorney', ahead(9))], stages: ['Intake', 'In Progress'], updates: [] },
    { title: 'Larger housing for family of seven', client: C.Fatima, type: 'Housing', priority: 'Medium', stage: 'Intake', openedAt: ago(8), dueDate: ahead(50), assignedTo: maryam, description: 'Current 2-bedroom apartment overcrowded.', tasks: [t('Housing authority waitlist application', ahead(10))], stages: ['Intake'], updates: [] },
    { title: 'Initial resettlement services (first 90 days)', client: C.Abdi, type: 'Benefits', priority: 'Urgent', stage: 'In Progress', openedAt: ago(30), dueDate: ahead(60), assignedTo: daniel, description: 'Core services: ID, Social Security card, benefits, orientation.', tasks: [t('Apply for Social Security card', ago(25), true), t('Cultural orientation sessions', ago(5)), t('Open bank account', ahead(3))], stages: ['Intake', 'In Progress'], updates: [upd(daniel, 7, 'Remember: cultural orientation is every Wednesday at 1 PM.')] },
    { title: 'English language classes enrollment', client: C.Nadia, type: 'Education', priority: 'Low', stage: 'Resolved', openedAt: ago(500), dueDate: ago(450), resolvedAt: ago(470), assignedTo: admin, description: 'Enrolled in evening ESL program.', tasks: [t('Placement test', ago(495), true), t('Register for classes', ago(480), true)], stages: ['Intake', 'In Progress', 'Resolved'], updates: [] },
    { title: 'Medicare enrollment and prescriptions', client: C.Hassan, type: 'Medical', priority: 'Medium', stage: 'Resolved', openedAt: ago(700), dueDate: ago(650), resolvedAt: ago(640), assignedTo: maryam, description: 'Senior client; prescription coverage completed.', tasks: [t('Medicare application', ago(690), true)], stages: ['Intake', 'Resolved'], updates: [] },
    { title: 'Airport pickup and temporary housing', client: C.Grace, type: 'Housing', priority: 'Urgent', stage: 'Resolved', openedAt: ago(16), dueDate: ago(13), resolvedAt: ago(14), assignedTo: daniel, description: 'Newly arrived; placed in furnished apartment.', tasks: [t('Airport pickup', ago(14), true), t('Stock apartment with essentials', ago(13), true)], stages: ['Intake', 'Resolved'], updates: [upd(daniel, 14, 'Welcome to New Haven! Your apartment keys are ready.')] },
    { title: 'Community college enrollment', client: C.Grace, type: 'Education', priority: 'Medium', stage: 'Intake', openedAt: ago(3), dueDate: ahead(35), assignedTo: daniel, description: 'Wants to study nursing.', tasks: [t('Request transcript translation', ahead(8)), t('Financial aid application', ahead(20))], stages: ['Intake'], updates: [] },
    { title: 'Commercial driver license (CDL) pathway', client: C.Mohammad, type: 'Employment', priority: 'Medium', stage: 'In Progress', openedAt: ago(55), dueDate: ahead(25), assignedTo: admin, description: 'Has driving experience; pursuing CDL for trucking job.', tasks: [t('Pass written permit test', ago(30), true), t('Enroll in CDL school', ago(4)), t('Road test', ahead(21))], stages: ['Intake', 'In Progress'], updates: [upd(admin, 29, 'Great job passing your written permit test!')] },
    { title: 'Child care assistance', client: C.Rania, type: 'Benefits', priority: 'High', stage: 'Awaiting Documents', openedAt: ago(18), dueDate: ahead(6), assignedTo: sofia, description: 'Needs subsidized child care to start new job.', tasks: [t('Employer verification letter', ago(2)), t('Submit child care application', ahead(5))], stages: ['Intake', 'Awaiting Documents'], updates: [] },
    { title: 'Job placement – retail', client: C.Nadia, type: 'Employment', priority: 'Medium', stage: 'Resolved', openedAt: ago(240), dueDate: ago(200), resolvedAt: ago(205), assignedTo: sofia, description: 'Placed in full-time retail position.', tasks: [t('Interview practice', ago(230), true), t('Job offer accepted', ago(205), true)], stages: ['Intake', 'In Progress', 'Resolved'], updates: [] },
    { title: 'Benefits renewal', client: C.Omar, type: 'Benefits', priority: 'Low', stage: 'Resolved', openedAt: ago(120), dueDate: ago(90), resolvedAt: ago(100), assignedTo: sofia, description: 'Annual benefits renewal.', tasks: [t('Submit renewal form', ago(105), true)], stages: ['Intake', 'Resolved'], updates: [] },
  ];
  const cases = await Case.insertMany(caseData.map(({ stages, updates, ...c }) => ({
    ...c, organization: O, client: c.client._id, assignedTo: c.assignedTo._id, statusHistory: hist(c.openedAt, stages, c.assignedTo), clientUpdates: updates,
  })));
  const K = (s) => cases.find((c) => c.title.startsWith(s));

  // Internal notes (never shown in the client portal)
  const n = (caseTitle, author, d, category, body) => ({ organization: O, case: K(caseTitle)._id, author: author._id, category, body, createdAt: ago(d), updatedAt: ago(d) });
  await Note.insertMany([
    n('Secure long-term', maryam, 38, 'Office Visit', 'Intake meeting with Mr. Rahimi and his wife (Dari interpreter present). Family needs a 3-bedroom unit near the children\'s school. Monthly budget about $1,700.'),
    n('Secure long-term', maryam, 20, 'Phone Call', 'Two landlords declined due to lack of U.S. credit history. Discussed co-signer program and deposit assistance options.'),
    n('Secure long-term', maryam, 4, 'Home Visit', 'Visited temporary unit. Family is anxious about the lease end date. One application pending with Elm Street Properties; viewing scheduled.'),
    n('Legal clinic', maryam, 58, 'Referral', 'Referred to partner legal clinic. Attorney intake scheduled.'),
    n('Legal clinic', maryam, 12, 'Phone Call', 'Attorney says identity documents are still missing. Client contacting relatives to send copies. Deadline is close.'),
    n('Health insurance', daniel, 33, 'Office Visit', 'Client reports difficulty affording medication. Started Medicaid application the same day.'),
    n('Health insurance', daniel, 6, 'Phone Call', 'Medicaid approved. Specialist clinic has a 3-week wait; asked to be added to cancellation list.'),
    n('Apartment repair', sofia, 14, 'Home Visit', 'Heating system not working, indoor temperature 58°F. Children in the home. Took photos and contacted landlord by email.'),
    n('Apartment repair', sofia, 5, 'Phone Call', 'Landlord still not responding. Preparing complaint to city housing code enforcement.'),
    n('Initial resettlement', daniel, 28, 'Office Visit', 'Completed intake and home safety orientation. SSN application submitted.'),
    n('Initial resettlement', daniel, 7, 'Office Visit', 'Client attended 2 of 4 orientation sessions; missed last one due to bus confusion. Gave transit map in Somali.'),
    n('Commercial driver', admin, 29, 'General', 'Passed CDL written permit test on first attempt.'),
    n('Child care', sofia, 9, 'Phone Call', 'New employer will provide verification letter this week. Job starts in two weeks — time-sensitive.'),
    n('Vocational training', sofia, 25, 'Referral', 'Accepted into union apprenticeship program.'),
  ]);

  // ---------------- Tasks (client-facing and staff) ----------------
  const ct = (client, title, description, due, extra = {}) => ({
    organization: O, audience: 'client', client: C[client]._id, assignedTo: clientUsers[client]?._id, title, description, dueDate: due, createdBy: C[client].assignedTo, ...extra,
  });
  const st = (who, title, client, due, extra = {}) => ({
    organization: O, audience: 'staff', assignedTo: who._id, client: client ? C[client]._id : undefined, title, dueDate: due, createdBy: admin._id, ...extra,
  });
  await Task.insertMany([
    ct('Ahmad', 'Upload proof of income', 'Upload your most recent pay stub or benefits letter (PDF or photo).', ahead(3), { case: K('Secure long-term')._id, priority: 'High', requiresVerification: true }),
    ct('Ahmad', 'Visit the apartment on Elm Street', 'Go to the apartment viewing with your caseworker. Bring your ID.', ahead(2), { case: K('Secure long-term')._id }),
    ct('Ahmad', 'Complete English placement test', 'Take the 20-minute placement test at the Community Learning Center.', ago(3), { program: P.LAN._id }),
    ct('Ahmad', 'Write a list of your past jobs', 'Write your past jobs and dates. We will use it for your resume.', ahead(6), { case: K('Employment readiness')._id, program: P.EMP._id }),
    ct('Ahmad', 'Attend orientation about U.S. leases', 'A 30-minute session about rental rules and tenant rights.', ago(20), { status: 'Completed', completedAt: ago(19) }),
    ct('Zahra', 'Upload a copy of your identity document', 'The legal clinic needs a clear copy of your identity document.', ahead(2), { case: K('Legal clinic')._id, priority: 'Urgent', requiresVerification: true }),
    ct('Zahra', 'Attend parent-teacher meeting', 'Meet your children\'s teachers on Thursday at 3 PM.', ahead(5)),
    ct('Amina', 'Get two passport photos', 'Needed for your work authorization renewal.', ago(1), { case: K('Work authorization')._id }),
    ct('Amina', 'Complete career interest form', 'Answer 15 short questions about the work you like.', ahead(9), { program: P.EMP._id, status: 'Submitted', requiresVerification: true, clientNote: 'I finished the form on paper and gave it to Sofia.' }),
    ct('Omar', 'Register for the licensing exam', 'Use the link your caseworker sent you to register.', ahead(30), { case: K('Vocational training')._id }),
    ct('Mohammad', 'Attend CDL school orientation', 'First class is Monday 8 AM at Valley Driving School.', ahead(4), { case: K('Commercial driver')._id }),
    ct('Grace', 'Bring your school transcripts', 'Bring any school certificates you have so we can translate them.', ahead(8), { case: K('Community college')._id }),
    ct('Grace', 'Attend cultural orientation session 2', 'Wednesday 1 PM, Harbor Light Office, Room B.', ahead(3), { program: P.ORI._id }),
    st(maryam, 'Call Elm Street Properties about application', 'Ahmad', ahead(1), { priority: 'High', case: K('Secure long-term')._id }),
    st(maryam, 'Prepare translation request for legal letters', 'Zahra', ago(1), { priority: 'Urgent' }),
    st(daniel, 'Follow up on specialist cancellation list', 'Joseph', ago(2), { priority: 'High' }),
    st(sofia, 'File housing code complaint', 'Carlos', ago(3), { priority: 'High', case: K('Apartment repair')._id }),
    st(sofia, 'Update employer list for job fair', null, ahead(10), { priority: 'Low' }),
    st(daniel, 'Order bus passes for new arrivals', null, ahead(4), { status: 'Completed', completedAt: ago(1) }),
    st(admin, 'Quarterly report to funder', null, ahead(14), { priority: 'Medium', createdBy: admin._id }),
  ]);

  // ---------------- Appointments ----------------
  const ap = (client, worker, title, type, when, loc, interp, extra = {}) => ({
    organization: O, client: C[client]._id, caseworker: worker._id, title, type, startsAt: when, location: loc, interpreterNeeded: interp, durationMin: 60, ...extra,
  });
  await Appointment.insertMany([
    ap('Ahmad', maryam, 'Apartment viewing – Elm St', 'Home Visit', at(ahead(2), 10), '45 Elm St, New Haven', true, { case: K('Secure long-term')._id, status: 'Confirmed', internalNotes: 'Landlord prefers morning visits.' }),
    ap('Ahmad', sofia, 'Resume workshop', 'Employment', at(ahead(6), 14), 'Online video call', true, { mode: 'Virtual', meetingLink: 'https://meet.example.org/rcms-resume-ahmad' }),
    ap('Zahra', maryam, 'Legal clinic document review', 'Legal', at(ahead(1), 14), 'Partner Legal Clinic, 200 Orange St', true),
    ap('Joseph', daniel, 'Specialist consultation (coordination)', 'Medical', at(ahead(5), 9, 30), 'Community Health Center', true, { durationMin: 90 }),
    ap('Amina', daniel, 'Work authorization paperwork session', 'Legal', at(ahead(3), 11), 'Harbor Light Office', false, { changeRequest: { type: 'Reschedule', reason: 'I have a class at that time.', preferredTime: 'Any afternoon next week', status: 'Pending', requestedAt: ago(1) } }),
    ap('Abdi', daniel, 'Cultural orientation – session 3', 'Program', at(ahead(1), 13), 'Harbor Light Office – Room B', true),
    ap('Carlos', sofia, 'Housing code inspection', 'Home Visit', at(ahead(4), 15), 'Client home', false),
    ap('Rania', sofia, 'Child care application', 'Follow-up', at(ahead(6), 10), 'Harbor Light Office', false),
    ap('Grace', daniel, 'College admissions visit', 'Employment', at(ahead(9), 13), 'Gateway Community College', true),
    ap('Fatima', maryam, 'Housing authority intake', 'Intake', at(ahead(11), 9), 'Housing Authority Office', true),
    ap('Mohammad', admin, 'CDL school check-in', 'Employment', at(ahead(7), 16), 'Phone call', true, { mode: 'Phone', durationMin: 30 }),
    ap('Ahmad', maryam, 'Initial intake', 'Intake', at(ago(38), 10), 'Harbor Light Office', true, { status: 'Completed' }),
    ap('Ahmad', maryam, 'Housing follow-up', 'Follow-up', at(ago(10), 11), 'Harbor Light Office', true, { status: 'Completed' }),
    ap('Abdi', daniel, 'Cultural orientation – session 2', 'Program', at(ago(7), 13), 'Harbor Light Office – Room B', true, { status: 'No-show' }),
    ap('Layla', sofia, 'Counseling referral check-in', 'Follow-up', at(ago(130), 11), 'Harbor Light Office', false, { status: 'Completed' }),
    ap('Joseph', daniel, 'Benefits interview prep', 'Follow-up', at(ago(60), 10), 'Harbor Light Office', true, { status: 'Completed' }),
    ap('Omar', sofia, 'Apprenticeship orientation', 'Employment', at(ago(22), 9), 'Union Training Center', true, { status: 'Completed' }),
    ap('Zahra', maryam, 'School enrollment visit', 'Intake', at(ago(70), 9), 'District Welcome Center', true, { status: 'Completed' }),
    ap('Carlos', sofia, 'Initial housing complaint meeting', 'Follow-up', at(ago(14), 15), 'Harbor Light Office', false, { status: 'Cancelled' }),
  ]);

  // ---------------- Documents (files stored privately) ----------------
  const fileDocs = [];
  const file = (title) => {
    const buf = samplePdf(title);
    const f = new DocumentFile({ organization: O, data: buf, mimeType: 'application/pdf', size: buf.length });
    fileDocs.push(f);
    return { file: f._id, filename: `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`, mimeType: 'application/pdf', size: buf.length };
  };
  const doc = (client, title, documentType, status, extra = {}) => {
    const withFile = !['Requested'].includes(status);
    return {
      organization: O, client: C[client]._id, title, documentType, status, requestedBy: C[client].assignedTo, requestedAt: ago(15),
      versions: withFile ? [{ ...file(title), uploadedBy: clientUsers[client]?._id || C[client].assignedTo, uploadedAt: ago(5) }] : [],
      ...extra,
    };
  };
  const docList = [
    doc('Ahmad', 'Proof of income (pay stub)', 'Income', 'Requested', { dueDate: ahead(3), instructions: 'Your most recent pay stub or benefits letter.' }),
    doc('Ahmad', 'Employment authorization card', 'Immigration', 'Approved', { reviewedBy: maryam._id, reviewedAt: ago(30), expirationDate: ahead(45) }),
    doc('Ahmad', 'Proof of address', 'Proof of Address', 'Resubmission Required', { reviewNote: 'The photo is blurry and the address is cut off. Please upload a clear photo of the whole letter.', reviewedBy: maryam._id, reviewedAt: ago(2) }),
    doc('Zahra', 'Identity document copy', 'Identity', 'Requested', { dueDate: ahead(2), instructions: 'A clear copy of both sides of your identity document.' }),
    doc('Zahra', 'Children\'s immunization records', 'Medical', 'Approved', { reviewedBy: maryam._id, reviewedAt: ago(75) }),
    doc('Joseph', 'Health insurance card', 'Medical', 'Under Review', { reviewedBy: daniel._id }),
    doc('Amina', 'Passport photo', 'Identity', 'Submitted', { dueDate: ahead(1) }),
    doc('Omar', 'Electrician credential evaluation', 'Education', 'Approved', { reviewedBy: sofia._id, reviewedAt: ago(68) }),
    doc('Carlos', 'Photos of heating problem', 'Other', 'Submitted'),
    doc('Rania', 'Employer verification letter', 'Employment', 'Requested', { dueDate: ahead(4) }),
    doc('Mohammad', 'CDL learner\'s permit', 'Identity', 'Approved', { reviewedBy: admin._id, reviewedAt: ago(28), expirationDate: ahead(150) }),
    doc('Nadia', 'Lease agreement', 'Proof of Address', 'Expired', { expirationDate: ago(20), reviewedBy: admin._id, reviewedAt: ago(380) }),
    doc('Grace', 'School transcripts', 'Education', 'Requested', { dueDate: ahead(8) }),
  ];
  await DocumentFile.insertMany(fileDocs);
  await Document.insertMany(docList);

  // ---------------- Referrals ----------------
  const rf = (client, category, providerName, status, days, extra = {}) => ({
    organization: O, client: C[client]._id, category, providerName, status, referralDate: ago(days), referredBy: C[client].assignedTo, ...extra,
  });
  await Referral.insertMany([
    rf('Ahmad', 'Housing', 'Elm City Housing Partners', 'Accepted', 25, { providerContact: '(203) 555-0300', followUpDate: ahead(3), reason: 'Affordable 3-bedroom units' }),
    rf('Zahra', 'Legal assistance', 'Partner Legal Clinic', 'Accepted', 58, { providerContact: 'intake@legalclinic.example.org', followUpDate: ahead(1) }),
    rf('Joseph', 'Healthcare', 'Community Health Center', 'Completed', 33, { outcome: 'Enrolled as new patient; primary care visit completed.' }),
    rf('Amina', 'Education', 'Gateway Community College Advising', 'Sent', 10, { followUpDate: ago(1) }),
    rf('Abdi', 'Food assistance', 'Downtown Food Pantry', 'Completed', 27, { outcome: 'Registered for weekly food pickup.' }),
    rf('Carlos', 'Legal assistance', 'Tenant Rights Network', 'Pending', 6, { followUpDate: ahead(2), reason: 'Landlord not repairing heat' }),
    rf('Fatima', 'Community services', 'Afghan Community Association', 'Completed', 90, { outcome: 'Connected with women\'s support group.' }),
    rf('Grace', 'Transportation', 'CT Transit Reduced Fare Program', 'Accepted', 12),
    rf('Nadia', 'Employment', 'Workforce Alliance', 'Declined', 300, { outcome: 'Client found a job independently.' }),
    rf('Omar', 'Employment', 'Union Apprenticeship Program', 'Completed', 95, { outcome: 'Accepted into apprenticeship.' }),
    rf('Rania', 'Community services', 'Child Care Resource Network', 'Sent', 9, { followUpDate: ahead(4) }),
  ]);

  // ---------------- Conversations & messages ----------------
  const convo = async (client, worker, subject, msgs) => {
    const conv = await Conversation.create({ organization: O, client: C[client]._id, clientUser: clientUsers[client]._id, staff: worker._id, subject });
    const docs = msgs.map(([who, body, minsAgo, read], i) => ({
      organization: O, conversation: conv._id, sender: who === 'c' ? clientUsers[client]._id : worker._id, senderRole: who === 'c' ? 'client' : 'staff',
      body, createdAt: new Date(now - minsAgo * 60000), updatedAt: new Date(now - minsAgo * 60000), readAt: read ? new Date(now - (minsAgo - 5) * 60000) : undefined, _i: i,
    }));
    await Message.insertMany(docs.map(({ _i, ...d }) => d));
    const last = docs[docs.length - 1];
    conv.lastMessageAt = last.createdAt;
    conv.lastMessagePreview = last.body.slice(0, 90);
    conv.unreadForStaff = docs.filter((d) => d.senderRole === 'client' && !d.readAt).length;
    conv.unreadForClient = docs.filter((d) => d.senderRole === 'staff' && !d.readAt).length;
    await conv.save();
  };
  await convo('Ahmad', maryam, 'Apartment viewing', [
    ['s', 'Hello Ahmad, the apartment on Elm Street is available for a viewing on Thursday at 10 AM. Can you come?', 60 * 26, true],
    ['c', 'Yes, I can come. Should I bring my wife?', 60 * 25, true],
    ['s', 'Yes, please both come. Bring your ID. A Dari interpreter will be there.', 60 * 24, true],
    ['c', 'Thank you. Did you receive my income letter?', 45, false],
  ]);
  await convo('Ahmad', sofia, 'Resume workshop', [['s', 'Hi Ahmad, I scheduled a resume workshop for you next week. The video link is in your appointments.', 60 * 5, false]]);
  await convo('Zahra', maryam, 'Identity document', [
    ['s', 'Hello Zahra, the legal clinic still needs your identity document. Can you upload it this week?', 60 * 50, true],
    ['c', 'My cousin is sending it. I will upload it tomorrow.', 60 * 30, false],
  ]);
  await convo('Amina', daniel, 'Appointment time', [
    ['c', 'Hello Daniel, I have a class on Thursday morning. Can we change the time?', 60 * 20, true],
    ['s', 'Of course. Please use the "Request change" button and tell me which days work for you.', 60 * 19, true],
  ]);
  await convo('Mohammad', admin, 'CDL school', [['c', 'I started CDL school today. The teacher is very good.', 60 * 70, false]]);

  // ---------------- Notifications ----------------
  const nt = (user, title, message, category, link, d, read) => ({
    organization: O, recipient: user._id, title, message, category, link, createdAt: ago(d), updatedAt: ago(d), readAt: read ? ago(d) : undefined,
  });
  await Notification.insertMany([
    nt(maryam, 'New message from a client', 'Ahmad Rahimi: Thank you. Did you receive my income letter?', 'messages', '/messages', 0.03, false),
    nt(maryam, 'Case escalated', 'Legal clinic referral and document support', 'cases', `/cases/${K('Legal clinic')._id}`, 2, false),
    nt(maryam, 'Overdue task', 'Prepare translation request for legal letters', 'tasks', '/tasks', 1, true),
    nt(daniel, 'Reschedule request from a client', 'Amina Diallo: Work authorization paperwork session', 'appointments', '/appointments', 1, false),
    nt(daniel, 'New document submitted', 'Amina Diallo: Passport photo', 'documents', '/documents', 0.5, false),
    nt(sofia, 'New document submitted', 'Carlos Mendoza: Photos of heating problem', 'documents', '/documents', 3, false),
    nt(admin, 'New message from a client', 'Mohammad Stanikzai: I started CDL school today.', 'messages', '/messages', 0.05, false),
    nt(admin, 'New client registered', 'Grace Uwimana (RC-2026-0013)', 'clients', `/clients/${C.Grace._id}`, 14, true),
    nt(clientUsers.Ahmad, 'Document needs to be uploaded again', 'Proof of address', 'documents', '/portal/documents', 2, false),
    nt(clientUsers.Ahmad, 'New message from your caseworker', 'Hi Ahmad, I scheduled a resume workshop for you next week.', 'messages', '/portal/messages', 0.2, false),
    nt(clientUsers.Ahmad, 'New task for you', 'Upload proof of income', 'tasks', '/portal/tasks', 3, true),
    nt(clientUsers.Ahmad, 'Appointment reminder', 'Apartment viewing – Elm St', 'appointments', '/portal/appointments', 0.5, false),
    nt(clientUsers.Zahra, 'Document requested', 'Identity document copy', 'documents', '/portal/documents', 3, false),
  ]);

  // ---------------- A few audit events ----------------
  await Activity.insertMany([
    { organization: O, user: admin._id, userName: admin.name, userRole: 'admin', action: 'create', entity: 'System', message: 'Database seeded with fictional sample data', createdAt: ago(0.01) },
    { organization: O, user: maryam._id, userName: maryam.name, userRole: 'caseworker', action: 'update', entity: 'Case', entityId: K('Legal clinic')._id, message: 'Escalated case "Legal clinic referral and document support"', createdAt: ago(2) },
    { organization: O, user: maryam._id, userName: maryam.name, userRole: 'caseworker', action: 'review', entity: 'Document', message: 'Marked "Proof of address" as Resubmission Required', createdAt: ago(2) },
    { organization: O, user: daniel._id, userName: daniel.name, userRole: 'caseworker', action: 'create', entity: 'Client', entityId: C.Grace._id, message: 'Registered client RC-2026-0013', createdAt: ago(14) },
  ]);

  // ---------------- Second organization (isolation demo) ----------------
  const [nvAdmin] = await User.insertMany([{ organization: org2._id, name: 'Northern Valley Admin', email: 'admin@nvra.example.org', password: pwHash, role: 'admin' }]);
  await Client.insertMany({ caseNumber: `RC-${year}-0001`,
    organization: org2._id, firstName: 'Samir', lastName: 'Nazari', dateOfBirth: new Date('1990-01-01'), gender: 'Male', countryOfOrigin: 'Afghanistan',
    primaryLanguage: 'Dari', arrivalDate: ago(50), immigrationCategory: 'SIV', assignedTo: nvAdmin._id,
  });

  await Organization.updateMany({ _id: { $in: [org._id, org2._id] } }, { seedComplete: true });
  log(`Seeded 2 organizations, ${Object.keys(staff).length} staff, ${Object.keys(clientUsers).length} client portal accounts, ${clients.length} clients, ${households.length} households, ${programs.length} programs, ${cases.length} cases.`);
  log('Demo logins (password Demo@2026): admin@rcms.org, maryam@rcms.org (caseworker), viewer@rcms.org, client@rcms.org (refugee portal)');
}

module.exports = { seedDatabase };
