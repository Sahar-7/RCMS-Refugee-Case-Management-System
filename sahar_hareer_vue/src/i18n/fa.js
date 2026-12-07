// Dari (دری). Draft translation – should be reviewed by a native speaker before production use.
export default {
  langName: 'دری',
  nav: { home: 'خانه', case: 'پرونده من', programs: 'برنامه‌ها', tasks: 'کارهای من', appointments: 'ملاقات‌ها', documents: 'اسناد', messages: 'پیام‌ها', notifications: 'اطلاعیه‌ها', profile: 'معلومات من', signOut: 'خروج', more: 'بیشتر' },
  common: {
    loading: 'در حال بارگذاری…', retry: 'دوباره کوشش کنید', error: 'مشکلی پیش آمد', save: 'ذخیره', saving: 'در حال ذخیره…', cancel: 'لغو', send: 'ارسال', sending: 'در حال ارسال…', close: 'بستن',
    due: 'تا تاریخ {date}', overdue: 'تاریخ آن گذشته است', upload: 'بارگذاری', uploading: 'در حال بارگذاری…', download: 'دانلود', viewAll: 'دیدن همه', optional: 'اختیاری', back: 'بازگشت',
  },
  home: {
    welcome: 'خوش آمدید، {name}', subtitle: 'این‌جا وضعیت خدمات شما را می‌بینید.', nextTitle: 'کار بعدی شما', nextEmpty: 'همه چیز درست است! فعلاً کاری لازم نیست.',
    caseworker: 'مددکار شما', message: 'ارسال پیام', upcoming: 'ملاقات‌های آینده', noAppointments: 'ملاقات آینده ندارید.', programs: 'برنامه‌های من',
    updates: 'تازه‌ترین معلومات', noUpdates: 'هنوز معلومات تازه نیست.', tasks: 'کارهای باقی‌مانده', documents: 'اسناد لازم', unread: 'پیام‌های تازه', appointments: 'ملاقات‌ها',
    stepDocument: 'بارگذاری کنید: {title}', stepTask: 'انجام دهید: {title}', stepAppointment: 'بروید به: {title}', noCaseworker: 'به زودی یک مددکار برای شما تعیین می‌شود.',
  },
  case: {
    title: 'پرونده من', intro: 'این صفحه نشان می‌دهد که مددکار شما چگونه به شما کمک می‌کند. این صفحه هیچ تصمیمی در مورد وضعیت مهاجرتی شما را نشان نمی‌دهد.',
    started: 'شروع شده در {date}', followUp: 'پیگیری بعدی: {date}', todo: 'آنچه از شما لازم داریم', updates: 'پیام‌های مددکار شما', progress: 'پیشرفت',
    referrals: 'خدماتی که شما را به آن‌ها وصل کردیم', noCases: 'شما پرونده باز ندارید.', closed: 'پرونده‌های تکمیل شده', nothingNeeded: 'فعلاً چیزی از شما لازم نیست.',
  },
  stage: { Intake: 'در حال شروع', 'In Progress': 'در حال کار روی آن هستیم', 'Awaiting Documents': 'منتظر اسناد', Resolved: 'تکمیل شد' },
  caseType: { Housing: 'مسکن', Employment: 'کار', Legal: 'معرفی برای کمک حقوقی', Medical: 'صحت', Education: 'تعلیم و تحصیل', Benefits: 'کمک‌های دولتی' },
  programs: {
    title: 'برنامه‌های من', enrolled: 'عضو شده در {date}', coordinator: 'هماهنگ‌کننده', schedule: 'زمان', where: 'مکان', progress: 'پیشرفت', attendance: 'حاضری',
    sessions: 'جلسات بعدی', tasks: 'کارهای این برنامه', empty: 'شما هنوز در هیچ برنامه‌ای نیستید. از مددکار خود در مورد برنامه‌های مفید بپرسید.',
  },
  enrollment: { Active: 'فعال', Pending: 'منتظر تأیید', Waitlisted: 'در لیست انتظار', Completed: 'تکمیل شد', Withdrawn: 'متوقف شد' },
  tasks: {
    title: 'کارهای من', intro: 'کارهایی که مددکار شما از شما خواسته است.', markDone: 'این کار را انجام دادم', confirmTitle: 'آیا این کار را تمام کردید؟', note: 'یادداشت برای مددکار',
    todo: 'باید انجام شود', submitted: 'منتظر بررسی مددکار', done: 'انجام شد', empty: 'فعلاً کاری ندارید. آفرین!', uploadHint: 'اگر فایل می‌فرستید، به بخش اسناد بروید.', markedDone: 'تشکر! به مددکار شما اطلاع داده شد.',
  },
  appointments: {
    title: 'ملاقات‌های من', upcoming: 'آینده', past: 'گذشته', join: 'پیوستن به تماس تصویری', confirm: 'تأیید می‌کنم که می‌آیم', confirmed: 'شما این ملاقات را تأیید کردید',
    change: 'تغییر یا لغو', requestTitle: 'درخواست تغییر', reschedule: 'تغییر وقت', cancel: 'لغو ملاقات', reason: 'دلیل', preferred: 'چه وقتی برای شما بهتر است؟',
    sendRequest: 'ارسال درخواست', requestSent: 'درخواست شما ارسال شد. مددکار شما جواب می‌دهد.', pending: 'درخواست تغییر ارسال شد – منتظر جواب', interpreter: 'ترجمان حاضر خواهد بود',
    with: 'با {name}', empty: 'ملاقاتی این‌جا نیست.', phone: 'تماس تلفونی',
  },
  apptStatus: { Scheduled: 'تعیین شده', Confirmed: 'تأیید شده', Completed: 'انجام شد', 'No-show': 'حاضر نشدید', Cancelled: 'لغو شد' },
  documents: {
    title: 'اسناد من', intro: 'اسنادی را که مددکار شما می‌خواهد بارگذاری کنید. فقط شما و مددکار شما آن‌ها را می‌بینید.', needed: 'از شما لازم است', all: 'همه اسناد من',
    note: 'یادداشت مددکار', choose: 'انتخاب فایل', hint: 'PDF، JPG یا PNG، حداکثر ۴ میگابایت', shareNew: 'فرستادن یک سند دیگر', docTitle: 'این سند چیست؟',
    uploaded: 'بارگذاری شد! مددکار شما آن را بررسی می‌کند.', empty: 'هنوز سندی نیست.', noneNeeded: 'فعلاً سندی لازم نیست.', versions: '{n} فایل فرستاده شد',
  },
  docStatus: { Requested: 'لطفاً بارگذاری کنید', Submitted: 'فرستاده شد – منتظر بررسی', 'Under Review': 'در حال بررسی', Approved: 'قبول شد', Rejected: 'قبول نشد', 'Resubmission Required': 'لطفاً دوباره بارگذاری کنید', Expired: 'تاریخ آن گذشته' },
  messages: {
    title: 'تماس با مددکار من', notEmergency: 'پیام‌ها برای حالات اضطراری نیستند.', newMessage: 'پیام جدید', subject: 'موضوع', write: 'پیام خود را بنویسید…',
    empty: 'هنوز پیامی نیست. اولین پیام خود را به مددکار بفرستید.', officeHours: 'ساعات کاری', you: 'شما', choose: 'یک گفتگو را انتخاب کنید', start: 'شروع گفتگو', replyTime: 'مددکار شما معمولاً در ۱ تا ۲ روز کاری جواب می‌دهد.',
  },
  notifications: { title: 'اطلاعیه‌ها', markAll: 'همه را خوانده شده علامت بزن', empty: 'اطلاعیه تازه‌ای ندارید.' },
  profile: {
    title: 'معلومات من', clientId: 'شماره مراجع', contact: 'معلومات تماس', phone: 'تلفون', email: 'ایمیل', address: 'آدرس', city: 'شهر',
    emergency: 'تماس اضطراری', name: 'نام', relationship: 'نسبت', language: 'زبان', languageHint: 'پورتال به این زبان نشان داده می‌شود.',
    privacy: 'حریم خصوصی و رضایت', privacyNotice: 'اطلاعیه حریم خصوصی', consentPrivacy: 'اطلاعیه حریم خصوصی را خواندم',
    consentSharing: 'اجازه می‌دهم معلومات من در صورت ضرورت برای خدماتم با سازمان‌های همکار شریک شود',
    consentAi: 'مددکار من می‌تواند از ابزارهای هوش مصنوعی برای خلاصه کردن پرونده‌ام استفاده کند (نام و معلومات تماس من هرگز فرستاده نمی‌شود)',
    saved: 'تغییرات شما ذخیره شد.', password: 'تغییر رمز عبور', currentPassword: 'رمز فعلی', newPassword: 'رمز جدید', passwordHint: 'حداقل ۸ حرف، شامل حروف و اعداد.', passwordChanged: 'رمز عبور تغییر کرد.',
  },
};
