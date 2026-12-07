// Pashto (پښتو). Draft translation – should be reviewed by a native speaker before production use.
export default {
  langName: 'پښتو',
  nav: { home: 'کور', case: 'زما دوسیه', programs: 'پروګرامونه', tasks: 'زما کارونه', appointments: 'ملاقاتونه', documents: 'اسناد', messages: 'پیغامونه', notifications: 'خبرتیاوې', profile: 'زما معلومات', signOut: 'وتل', more: 'نور' },
  common: {
    loading: 'بارېږي…', retry: 'بیا هڅه وکړئ', error: 'یوه ستونزه پیدا شوه', save: 'خوندي کول', saving: 'خوندي کېږي…', cancel: 'لغوه', send: 'لېږل', sending: 'لېږل کېږي…', close: 'بندول',
    due: 'تر {date} پورې', overdue: 'نېټه یې تېره شوې', upload: 'پورته کول', uploading: 'پورته کېږي…', download: 'ښکته کول', viewAll: 'ټول وګورئ', optional: 'اختیاري', back: 'شاته',
  },
  home: {
    welcome: 'ښه راغلاست، {name}', subtitle: 'دلته ستاسو د خدماتو حالت وګورئ.', nextTitle: 'ستاسو بل کار', nextEmpty: 'هر څه سم دي! اوس هېڅ کار ته اړتیا نشته.',
    caseworker: 'ستاسو مرستندوی', message: 'پیغام ولېږئ', upcoming: 'راتلونکي ملاقاتونه', noAppointments: 'راتلونکی ملاقات نلرئ.', programs: 'زما پروګرامونه',
    updates: 'وروستي خبرونه', noUpdates: 'تر اوسه نوي خبرونه نشته.', tasks: 'پاتې کارونه', documents: 'اړین اسناد', unread: 'نوي پیغامونه', appointments: 'ملاقاتونه',
    stepDocument: 'پورته کړئ: {title}', stepTask: 'ترسره کړئ: {title}', stepAppointment: 'ورشئ: {title}', noCaseworker: 'ژر به تاسو ته یو مرستندوی وټاکل شي.',
  },
  case: {
    title: 'زما دوسیه', intro: 'دا پاڼه ښيي چې ستاسو مرستندوی څنګه درسره مرسته کوي. دا پاڼه ستاسو د مهاجرت د حالت په اړه هېڅ پرېکړه نه ښيي.',
    started: 'پیل شوې په {date}', followUp: 'بله تعقیبي کتنه: {date}', todo: 'له تاسو څه ته اړتیا لرو', updates: 'د مرستندوي پیغامونه', progress: 'پرمختګ',
    referrals: 'هغه خدمات چې تاسو ورسره وصل شوي یاست', noCases: 'تاسو خلاصه دوسیه نلرئ.', closed: 'بشپړې شوې دوسیې', nothingNeeded: 'اوس له تاسو هېڅ شي ته اړتیا نشته.',
  },
  stage: { Intake: 'پیل کېږي', 'In Progress': 'پرې کار کوو', 'Awaiting Documents': 'د اسنادو انتظار', Resolved: 'بشپړه شوه' },
  caseType: { Housing: 'استوګنځی', Employment: 'دنده', Legal: 'حقوقي مرستې ته معرفي', Medical: 'روغتیا', Education: 'زده کړه', Benefits: 'دولتي مرستې' },
  programs: {
    title: 'زما پروګرامونه', enrolled: 'ګډون شوی په {date}', coordinator: 'همغږی کوونکی', schedule: 'وخت', where: 'ځای', progress: 'پرمختګ', attendance: 'حاضري',
    sessions: 'راتلونکې غونډې', tasks: 'د دې پروګرام کارونه', empty: 'تاسو تر اوسه په هېڅ پروګرام کې نه یاست. له خپل مرستندوي څخه د ګټورو پروګرامونو په اړه وپوښتئ.',
  },
  enrollment: { Active: 'فعال', Pending: 'د منظورۍ انتظار', Waitlisted: 'د انتظار په لست کې', Completed: 'بشپړ شو', Withdrawn: 'ودرول شو' },
  tasks: {
    title: 'زما کارونه', intro: 'هغه کارونه چې ستاسو مرستندوي له تاسو غوښتي.', markDone: 'دا کار مې وکړ', confirmTitle: 'ایا دا کار مو بشپړ کړ؟', note: 'مرستندوي ته یادښت',
    todo: 'باید ترسره شي', submitted: 'د مرستندوي د کتنې انتظار', done: 'ترسره شو', empty: 'اوس کوم کار نلرئ. شاباس!', uploadHint: 'که فایل لېږئ، د اسنادو برخې ته لاړ شئ.', markedDone: 'مننه! ستاسو مرستندوي ته خبر ورکړل شو.',
  },
  appointments: {
    title: 'زما ملاقاتونه', upcoming: 'راتلونکي', past: 'تېر', join: 'ویډیو کال سره یوځای شئ', confirm: 'تاییدوم چې راځم', confirmed: 'تاسو دا ملاقات تایید کړ',
    change: 'بدلون یا لغوه', requestTitle: 'د بدلون غوښتنه', reschedule: 'وخت بدلول', cancel: 'ملاقات لغوه کول', reason: 'دلیل', preferred: 'کوم وخت تاسو ته ښه دی؟',
    sendRequest: 'غوښتنه ولېږئ', requestSent: 'ستاسو غوښتنه ولېږل شوه. مرستندوی به ځواب درکړي.', pending: 'د بدلون غوښتنه لېږل شوې – د ځواب انتظار', interpreter: 'ژباړونکی به حاضر وي',
    with: 'له {name} سره', empty: 'دلته کوم ملاقات نشته.', phone: 'ټلیفوني اړیکه',
  },
  apptStatus: { Scheduled: 'ټاکل شوی', Confirmed: 'تایید شوی', Completed: 'ترسره شو', 'No-show': 'حاضر نه شوئ', Cancelled: 'لغوه شو' },
  documents: {
    title: 'زما اسناد', intro: 'هغه اسناد پورته کړئ چې ستاسو مرستندوی یې غواړي. یوازې تاسو او ستاسو مرستندوی یې لیدلی شئ.', needed: 'له تاسو اړین دي', all: 'زما ټول اسناد',
    note: 'د مرستندوي یادښت', choose: 'فایل وټاکئ', hint: 'PDF، JPG یا PNG، تر ۴ میګابایټه', shareNew: 'بل سند ولېږئ', docTitle: 'دا سند څه دی؟',
    uploaded: 'پورته شو! ستاسو مرستندوی به یې وګوري.', empty: 'تر اوسه کوم سند نشته.', noneNeeded: 'اوس کوم سند ته اړتیا نشته.', versions: '{n} فایل لېږل شوی',
  },
  docStatus: { Requested: 'مهرباني وکړئ پورته یې کړئ', Submitted: 'لېږل شوی – د کتنې انتظار', 'Under Review': 'کتل کېږي', Approved: 'ومنل شو', Rejected: 'و نه منل شو', 'Resubmission Required': 'مهرباني وکړئ بیا یې پورته کړئ', Expired: 'نېټه یې تېره شوې' },
  messages: {
    title: 'له خپل مرستندوي سره اړیکه', notEmergency: 'پیغامونه د بیړنیو حالاتو لپاره نه دي.', newMessage: 'نوی پیغام', subject: 'موضوع', write: 'خپل پیغام ولیکئ…',
    empty: 'تر اوسه کوم پیغام نشته. خپل لومړی پیغام مرستندوي ته ولېږئ.', officeHours: 'د کار ساعتونه', you: 'تاسو', choose: 'یوه خبرې اترې وټاکئ', start: 'خبرې پیل کړئ', replyTime: 'ستاسو مرستندوی معمولاً په ۱ تر ۲ کاري ورځو کې ځواب درکوي.',
  },
  notifications: { title: 'خبرتیاوې', markAll: 'ټول لوستل شوي وښیه', empty: 'نوې خبرتیا نلرئ.' },
  profile: {
    title: 'زما معلومات', clientId: 'د مراجع شمېره', contact: 'د اړیکې معلومات', phone: 'ټلیفون', email: 'برېښنالیک', address: 'پته', city: 'ښار',
    emergency: 'بیړنۍ اړیکه', name: 'نوم', relationship: 'خپلوي', language: 'ژبه', languageHint: 'پورټل به په دې ژبه وښودل شي.',
    privacy: 'محرمیت او رضایت', privacyNotice: 'د محرمیت خبرتیا', consentPrivacy: 'د محرمیت خبرتیا مې ولوستله',
    consentSharing: 'اجازه ورکوم چې زما معلومات د اړتیا په وخت کې زما د خدماتو لپاره له همکارو سازمانونو سره شریک شي',
    consentAi: 'زما مرستندوی کولی شي زما د دوسیې د لنډیز لپاره د مصنوعي ځیرکتیا وسایل وکاروي (زما نوم او د اړیکې معلومات هېڅکله نه لېږل کېږي)',
    saved: 'ستاسو بدلونونه خوندي شول.', password: 'پټنوم بدلول', currentPassword: 'اوسنی پټنوم', newPassword: 'نوی پټنوم', passwordHint: 'لږ تر لږه ۸ توري، له تورو او شمېرو سره.', passwordChanged: 'پټنوم بدل شو.',
  },
};
