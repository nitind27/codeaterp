import Link from 'next/link';

export const metadata = {
  title: 'Privacy Policy — Codeat ERP | Codeat Infotech',
  description:
    'Official Privacy Policy for the Codeat ERP mobile application and web portal operated by Codeat Infotech.',
};

const EFFECTIVE_DATE = 'December 23, 2026';

const HIGHLIGHTS = [
  {
    title: 'Zero Third-Party Ads',
    detail: 'Codeat ERP contains no advertising SDKs, ad trackers, or data brokers.',
  },
  {
    title: 'Foreground Location Only',
    detail: 'GPS is checked only when you tap Clock In or Clock Out for attendance.',
  },
  {
    title: 'Encrypted Transport',
    detail: 'All traffic between the mobile app and erp.codeatinfotech.com uses HTTPS/TLS.',
  },
  {
    title: 'Data Deletion Rights',
    detail: 'Employees, interns, and students can request data review or removal anytime.',
  },
];

const SECTIONS = [
  {
    num: '1',
    title: 'Introduction & Scope',
    paragraphs: [
      'Codeat Infotech ("we", "our", or "us") operates the Codeat ERP mobile application (Android / iOS) and the Codeat ERP web portal at https://erp.codeatinfotech.com (collectively, the "Service"). This Privacy Policy explains how we collect, use, store, and safeguard personal information when authorized employees, interns, students, and managers use the Codeat ERP app and web platform.',
      'By signing in to or using Codeat ERP, you acknowledge the practices described in this policy. Codeat ERP is an internal enterprise resource planning and academy management platform provided for Codeat Infotech personnel and enrolled trainees.',
    ],
  },
  {
    num: '2',
    title: 'Information We Collect',
    paragraphs: [
      'We collect only the information strictly necessary to provide workplace, internship, and academic management features:',
    ],
    bullets: [
      {
        label: 'Account & Profile Data',
        text: 'Full name, work or registered email address, employee/student identification code, role, department, designation, phone number, date of birth, gender, postal address, and emergency contact details provided by you or your HR administrator.',
      },
      {
        label: 'Location Data (Foreground Only)',
        text: 'Approximate and precise GPS coordinates (latitude and longitude) collected strictly in the foreground at the moment you tap Clock In or Clock Out on the Attendance screen, to verify office geofence attendance unless remote attendance is enabled by your Administrator. We do not collect background location data when the app is closed or idle.',
      },
      {
        label: 'Photos & Media',
        text: 'Profile image selected voluntarily by you from your device gallery when updating your avatar. We do not scan or access other media files on your device.',
      },
      {
        label: 'Workspace, Academic & Communication Data',
        text: 'Attendance timestamps, leave applications, assigned tasks, project work submissions, administrative requests, grievances/complaints, performance goals/OKRs, certifications, expense reimbursement claims, team chat messages, and fee/payroll records.',
      },
      {
        label: 'Security & Session Metadata',
        text: 'Authentication tokens (JWT and single-device session identifier), basic device label, and activity timestamps used to prevent unauthorized multi-device access and protect account integrity.',
      },
    ],
  },
  {
    num: '3',
    title: 'How We Use Your Information',
    paragraphs: ['We process collected data solely for legitimate organizational and educational operations:'],
    bullets: [
      {
        label: 'Authentication & Access Control',
        text: 'Verifying user identity, enforcing role-based permissions, and maintaining single-device session security.',
      },
      {
        label: 'Attendance & Leave Management',
        text: 'Recording shift clock-in/clock-out times, verifying office geofence presence or admin-approved remote attendance, and processing leave balances.',
      },
      {
        label: 'Tasks, Projects & Academy Fees',
        text: 'Tracking assigned tasks and submissions, displaying enrolled courses, generating official fee payment receipts (PDF) and salary payslips, and managing HR requests.',
      },
      {
        label: 'Internal Communication',
        text: 'Delivering real-time channel messages and direct messages between active team members.',
      },
    ],
  },
  {
    num: '4',
    title: 'Location Permissions & Admin Controls',
    paragraphs: [
      'Codeat ERP requests Android/iOS foreground location permission (ACCESS_FINE_LOCATION and ACCESS_COARSE_LOCATION) exclusively for attendance check-in and check-out verification. You may sign in to the application from any location without GPS tracking.',
      'Geofence requirements are managed centrally by your organization Administrator. When remote attendance is not approved for your profile, GPS coordinates are checked against the designated office radius during Clock In and Clock Out. We never track continuous movement or background location.',
    ],
  },
  {
    num: '5',
    title: 'Data Sharing & Third Parties',
    paragraphs: [
      'We do not sell, rent, trade, or monetize your personal data. Codeat ERP does not include third-party advertising networks or behavioral tracking SDKs.',
      'Within the Codeat Infotech organization, your data is visible only on a strict need-to-know basis: you can view your own records, while authorized Administrators, HR managers, or assigned Project Managers can access operational records (such as attendance, leaves, tasks, and fee receipts) strictly within their granted role permissions.',
    ],
  },
  {
    num: '6',
    title: 'Data Storage, Security & Retention',
    paragraphs: [
      'All communication between the Codeat ERP app and https://erp.codeatinfotech.com is encrypted in transit using HTTPS/TLS. Passwords are stored using cryptographic hashing, and API endpoints enforce authenticated token and role authorization checks.',
      'We retain employment, internship, attendance, and financial receipt records for as long as your account remains active or as required to satisfy organizational, tax, and legal compliance obligations.',
    ],
  },
  {
    num: '7',
    title: 'Your Rights & Account / Data Deletion',
    paragraphs: [
      'You may review and update your contact phone number, address, date of birth, profile photo, and emergency contact details directly inside the Codeat ERP app or web portal under My Profile.',
      'To request a copy of your personal data, correction of inaccurate HR/academic records, or permanent deletion of your account and associated personal data (subject to statutory payroll/fee record retention laws), please contact our HR & Privacy Team by email at codeatinfotech@gmail.com with your registered email and Employee/Student ID. Valid deletion requests are verified and processed within 7–14 business days.',
    ],
  },
  {
    num: '8',
    title: "Children's Privacy",
    paragraphs: [
      'Codeat ERP is designed for adult employees, college interns, and trainees enrolled in technical programs at Codeat Infotech. We do not knowingly collect personal information from children under the age of 13. If you believe a minor under 13 has provided personal data without appropriate guardian authorization, please contact us immediately so we can delete such information.',
    ],
  },
  {
    num: '9',
    title: 'Changes to This Privacy Policy',
    paragraphs: [
      'We may update this Privacy Policy periodically to reflect new features, regulatory updates, or Google Play policy requirements. Any updates will be published on this page with an updated Effective Date.',
    ],
  },
  {
    num: '10',
    title: 'Contact Us',
    paragraphs: [
      'If you have questions, concerns, or data deletion/privacy requests regarding Codeat ERP, please contact:',
    ],
    contact: {
      company: 'Codeat Infotech',
      address: 'T-22 Anupam Amenity Center, Udhna Bus Depot, Surat - 394210, Gujarat, India',
      email: 'codeatinfotech@gmail.com',
      phone: '+91 89808 71371',
      website: 'https://erp.codeatinfotech.com',
    },
  },
];

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#F4F7FB] text-slate-900">
      {/* Executive Dark Top Header */}
      <header className="bg-[#0B1324] text-white border-b border-white/10">
        <div className="max-w-4xl mx-auto px-5 py-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/codeat-logo.png"
              alt="Codeat Infotech"
              className="h-9 w-auto object-contain"
            />
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              href="/terms"
              className="inline-flex items-center rounded-xl bg-white/10 border border-white/15 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:bg-white/20 transition"
            >
              Terms &amp; Conditions
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center rounded-xl bg-white text-[#0F172A] px-3.5 py-2 text-xs font-bold hover:bg-slate-100 transition"
            >
              Portal Sign In →
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-5 py-8 sm:py-10 space-y-6">
        {/* Title Hero Card */}
        <section className="rounded-2xl bg-[#0F172A] text-white p-6 sm:p-8 shadow-xl border border-slate-800">
          <p className="text-xs font-bold uppercase tracking-widest text-cyan-300">
            Codeat ERP · Official Legal Document
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-2">
            Privacy Policy
          </h1>
          <p className="text-sm text-slate-300 mt-2 max-w-2xl leading-relaxed">
            This Privacy Policy describes how <strong className="text-white">Codeat Infotech</strong> collects, uses, and protects your data across the <strong className="text-white">Codeat ERP</strong> Android/iOS application and web platform.
          </p>
          <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-300">
            <span><strong className="text-white">Application:</strong> Codeat ERP</span>
            <span><strong className="text-white">Developer:</strong> Codeat Infotech</span>
            <span><strong className="text-white">Effective Date:</strong> {EFFECTIVE_DATE}</span>
          </div>
        </section>

        {/* Key Highlights Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {HIGHLIGHTS.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm"
            >
              <div className="h-1.5 w-8 rounded-full bg-[#196B7A] mb-3" />
              <h2 className="text-sm font-extrabold text-slate-900">{item.title}</h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </section>

        {/* Full Policy Sections */}
        <section className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-sm space-y-7">
          {SECTIONS.map((sec) => (
            <article key={sec.num} className="space-y-2.5 border-b border-slate-100 pb-6 last:border-b-0 last:pb-0">
              <h2 className="text-lg font-extrabold text-[#0F172A] flex items-center gap-2.5">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0F172A] text-white text-xs font-bold">
                  {sec.num}
                </span>
                <span>{sec.title}</span>
              </h2>

              {sec.paragraphs?.map((p, idx) => (
                <p key={idx} className="text-sm text-slate-700 leading-relaxed">
                  {p}
                </p>
              ))}

              {sec.bullets && (
                <ul className="space-y-2 pt-1">
                  {sec.bullets.map((b) => (
                    <li
                      key={b.label}
                      className="rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-3 text-sm text-slate-700 leading-relaxed"
                    >
                      <span className="font-bold text-[#0F172A]">{b.label}: </span>
                      {b.text}
                    </li>
                  ))}
                </ul>
              )}

              {sec.contact && (
                <div className="mt-3 rounded-xl bg-[#0F172A] text-white p-5 space-y-1.5 text-sm">
                  <p className="font-extrabold text-base">{sec.contact.company}</p>
                  <p className="text-slate-300">{sec.contact.address}</p>
                  <p className="text-slate-200">
                    Email:{' '}
                    <a
                      href={`mailto:${sec.contact.email}`}
                      className="text-cyan-300 underline font-semibold"
                    >
                      {sec.contact.email}
                    </a>
                  </p>
                  <p className="text-slate-200">Phone: {sec.contact.phone}</p>
                  <p className="text-slate-200">
                    Website:{' '}
                    <a
                      href={sec.contact.website}
                      className="text-cyan-300 underline font-semibold"
                    >
                      {sec.contact.website}
                    </a>
                  </p>
                </div>
              )}
            </article>
          ))}
        </section>

        <footer className="text-center text-xs text-slate-500 pb-6">
          © {new Date().getFullYear()} Codeat Infotech · Codeat ERP · All Rights Reserved
        </footer>
      </main>
    </div>
  );
}
