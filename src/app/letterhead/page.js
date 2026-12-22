'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Layout from '../../components/Layout';
import LogoLoader from '../../components/LogoLoader';
import toast from 'react-hot-toast';

const A4_PX_W = 794;  // 210mm @ 96dpi
const A4_PX_H = 1123; // 297mm @ 96dpi

function formatDocDate(str) {
  if (!str) return '—';
  const d = new Date(`${str}T12:00:00`);
  if (Number.isNaN(d.getTime())) return str;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

function formatMoney(v) {
  if (v === '' || v == null) return '—';
  const n = parseInt(String(v).replace(/[^0-9]/g, ''), 10);
  return Number.isNaN(n) ? v : '₹' + n.toLocaleString('en-IN');
}

const OFFICIAL_STAMPS = [
  { id: 'hstamp', label: 'Company Stamp', src: '/letterhead/stamp/hstamp.png' },
  { id: 'nitinstamp', label: 'Nitin Stamp', src: '/letterhead/stamp/nitinstamp.png' },
  { id: 'pavanstamp', label: 'Pavan Stamp', src: '/letterhead/stamp/pavanstamp.png' },
];

const SIGN_STYLES = [
  { id: 'script', label: 'Brush Script', font: 'italic 700 44px "Brush Script MT", "Segoe Script", cursive' },
  { id: 'serif', label: 'Classic Serif', font: 'italic 600 36px Georgia, "Times New Roman", serif' },
  { id: 'formal', label: 'Executive Bold', font: '700 30px "K2D", "Plus Jakarta Sans", sans-serif' },
];

export default function LetterheadPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Cleanly separated modes: studio | builder | archive
  const [mode, setMode] = useState('studio');
  const [sideTab, setSideTab] = useState('setup'); // setup | stamps | signature

  // ERP Reference datasets
  const [employees, setEmployees] = useState([]);
  const [students, setStudents] = useState([]);
  const [projects, setProjects] = useState([]);
  const [savedDocs, setSavedDocs] = useState([]);

  // Document Generator state
  const [docCategory, setDocCategory] = useState('offer');
  const [agreementSubType, setAgreementSubType] = useState('client');
  const [personName, setPersonName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [docDate, setDocDate] = useState(new Date().toISOString().split('T')[0]);
  const [refNumber, setRefNumber] = useState('');
  const [docTitle, setDocTitle] = useState('Codeat Infotech Official Letterhead');

  // Agreement / Letter fields
  const [clientProjectName, setClientProjectName] = useState('');
  const [clientTotalValue, setClientTotalValue] = useState('');
  const [clientStartDate, setClientStartDate] = useState('');
  const [clientEndDate, setClientEndDate] = useState('');

  const [empDesignation, setEmpDesignation] = useState('');
  const [empJoiningDate, setEmpJoiningDate] = useState('');
  const [empProbationMonths, setEmpProbationMonths] = useState('3');
  const [empBondYears, setEmpBondYears] = useState('1');
  const [empSalary, setEmpSalary] = useState('');

  const [internName, setInternName] = useState('');
  const [internDuration, setInternDuration] = useState('3 Months');
  const [internTotalAmount, setInternTotalAmount] = useState('');
  const [internStipend, setInternStipend] = useState('');
  const [internStartEnd, setInternStartEnd] = useState('');

  const [courseName, setCourseName] = useState('');
  const [courseDuration, setCourseDuration] = useState('6 Months');
  const [courseFee, setCourseFee] = useState('');
  const [courseStartDate, setCourseStartDate] = useState('');
  const [courseEndDate, setCourseEndDate] = useState('');

  const [offerPosition, setOfferPosition] = useState('');
  const [offerJoiningDate, setOfferJoiningDate] = useState('');
  const [offerSalary, setOfferSalary] = useState('');
  const [offerTerms, setOfferTerms] = useState('');

  const [expDesignation, setExpDesignation] = useState('');
  const [expFromDate, setExpFromDate] = useState('');
  const [expToDate, setExpToDate] = useState('');
  const [expSummary, setExpSummary] = useState('');

  const [certTopic, setCertTopic] = useState('');
  const [certDuration, setCertDuration] = useState('3 Months');
  const [certDate, setCertDate] = useState(new Date().toISOString().split('T')[0]);

  // Studio pages & preview refs
  const [pages, setPages] = useState([
    {
      id: 1,
      html: `<p style="text-align:right;margin-bottom:14px;">Date: <strong>${formatDocDate(new Date().toISOString().split('T')[0])}</strong></p><p>To,<br><strong>Recipient Name</strong></p><p><br></p><p><strong>Subject:</strong> Official Communication</p><p><br></p><p>Dear Sir / Madam,</p><p>Write or edit your official letter content directly on this A4 sheet...</p><p><br></p><p>Yours sincerely,<br><strong>Codeat Infotech</strong></p>`,
    },
  ]);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const pageRefs = useRef({});
  const savedSelRef = useRef(null);
  const trayRef = useRef(null);

  // Placed Stamps & Signatures on A4
  const [overlays, setOverlays] = useState([]);
  const [selectedOverlayId, setSelectedOverlayId] = useState(null);
  const [availableStamps, setAvailableStamps] = useState(OFFICIAL_STAMPS);

  // Page / Print / Typography customization
  const [printWithoutBg, setPrintWithoutBg] = useState(false);
  const [showHeaderContact, setShowHeaderContact] = useState(true);
  const [zoomMode, setZoomMode] = useState('auto');
  const [autoScale, setAutoScale] = useState(0.76);
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.14);
  const [bodyMarginPreset, setBodyMarginPreset] = useState('standard');
  const [bodyLineHeight, setBodyLineHeight] = useState(1.65);
  const [bodyFontPx, setBodyFontPx] = useState(13.5);
  const [fontFamily, setFontFamily] = useState('K2D');
  const [fontSize, setFontSize] = useState('3');
  const [textColor, setTextColor] = useState('#1e293b');
  const [wordCount, setWordCount] = useState({ words: 0, chars: 0 });
  const [showFind, setShowFind] = useState(false);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [savingDoc, setSavingDoc] = useState(false);
  const [dragOverPageId, setDragOverPageId] = useState(null);

  // Signature Customizer state
  const sigCanvasRef = useRef(null);
  const isDrawingRef = useRef(false);
  const [sigPenColor, setSigPenColor] = useState('#0f172a');
  const [sigPenWidth, setSigPenWidth] = useState(2.5);
  const [typedSigName, setTypedSigName] = useState('Nitin Patel');
  const [typedSigTitle, setTypedSigTitle] = useState('Authorized Signatory');
  const [typedSigStyle, setTypedSigStyle] = useState('script');
  const [leftSignLabel, setLeftSignLabel] = useState('Accepted By (Signature)');
  const [rightSignLabel, setRightSignLabel] = useState('For Codeat Infotech · Authorized Signatory');

  const effectiveZoom = zoomMode === 'auto' ? autoScale : parseFloat(zoomMode);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const u = localStorage.getItem('user');
    if (!token || !u) { router.push('/login'); return; }
    const parsed = JSON.parse(u);
    if (parsed.role !== 'admin' && parsed.role !== 'hr') { router.push('/dashboard'); return; }
    setUser(parsed);
    loadInitialData(token);
  }, []);

  useEffect(() => {
    if (mode !== 'studio' || loading) return;
    const measure = () => {
      const el = trayRef.current;
      if (!el) return;
      const avail = Math.max(300, el.clientWidth - 36);
      const fit = Math.min(1, Math.max(0.45, Number((avail / A4_PX_W).toFixed(3))));
      setAutoScale(fit);
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro && trayRef.current) ro.observe(trayRef.current);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [mode, loading]);

  const loadInitialData = async (token) => {
    try {
      const [eRes, sRes, pRes, dRes] = await Promise.all([
        fetch('/api/employees', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/students', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/projects', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/letterhead', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const [eData, sData, pData, dData] = await Promise.all([eRes.json(), sRes.json(), pRes.json(), dRes.json()]);
      if (eData.success) setEmployees(eData.employees || []);
      if (sData.success) setStudents(sData.students || []);
      if (pData.success) setProjects(pData.projects || []);
      if (dData.success) setSavedDocs(dData.documents || []);
    } catch {
      toast.error('Error loading reference records');
    } finally {
      setLoading(false);
    }
  };

  const handleAutofillEmployee = (empId) => {
    const emp = employees.find((e) => String(e.id) === String(empId));
    if (!emp) return;
    setPersonName(emp.fullName || '');
    setContactNumber(emp.phone || '');
    setEmpDesignation(emp.designation || '');
    setOfferPosition(emp.designation || '');
    setExpDesignation(emp.designation || '');
    if (emp.joiningDate) {
      const jd = String(emp.joiningDate).slice(0, 10);
      setEmpJoiningDate(jd);
      setOfferJoiningDate(jd);
      setExpFromDate(jd);
    }
    if (emp.salary) {
      setEmpSalary(String(emp.salary));
      setOfferSalary(String(emp.salary));
    }
    toast.success(`Auto-filled from ${emp.fullName}`);
  };

  const handleAutofillStudent = (stuId) => {
    const stu = students.find((s) => String(s.id) === String(stuId));
    if (!stu) return;
    setPersonName(stu.fullName || '');
    setContactNumber(stu.mobileNumber || '');
    setCourseName(stu.courseName || '');
    setCourseDuration(stu.courseDuration || '6 Months');
    setCourseFee(String(stu.totalFees || ''));
    setCertTopic(stu.courseName || '');
    setCertDuration(stu.courseDuration || '6 Months');
    if (stu.joiningDate) setCourseStartDate(String(stu.joiningDate).slice(0, 10));
    toast.success(`Auto-filled from ${stu.fullName}`);
  };

  const handleAutofillProject = (projId) => {
    const proj = projects.find((p) => String(p.id) === String(projId));
    if (!proj) return;
    setPersonName(proj.clientName || '');
    setClientProjectName(proj.name || '');
    setClientTotalValue(String(proj.budget || ''));
    if (proj.startDate) setClientStartDate(String(proj.startDate).slice(0, 10));
    if (proj.endDate) setClientEndDate(String(proj.endDate).slice(0, 10));
    toast.success(`Auto-filled from project ${proj.name}`);
  };

  const buildDocumentHtml = (overrideCat, overrideSub) => {
    const cat = overrideCat || docCategory;
    const sub = overrideSub || agreementSubType;
    const name = personName.trim() || '—';
    const contact = contactNumber.trim() || '—';
    const dateStr = formatDocDate(docDate);
    const refHtml = refNumber.trim()
      ? `<div style="display:flex;justify-content:space-between;margin-bottom:10px;font-size:12px;color:#475569;"><span><strong>Ref:</strong> ${refNumber.trim()}</span><span>Date: <strong>${dateStr}</strong></span></div>`
      : `<p style="text-align:right;margin-bottom:10px;">Date: <strong>${dateStr}</strong></p>`;

    if (cat === 'blank') {
      return `${refHtml}<p>To,<br><strong>${name !== '—' ? name : 'Recipient Name'}</strong>${contact !== '—' ? `<br>${contact}` : ''}</p><p><br></p><p><strong>Subject:</strong> Official Communication</p><p><br></p><p>Dear Sir / Madam,</p><p>Write or edit your official letter content directly on this A4 sheet...</p><p><br></p><p>Yours sincerely,<br><strong>Codeat Infotech</strong></p>`;
    }

    if (cat === 'agreement' && sub === 'client') {
      return `
        ${refHtml}
        <h2 style="font-size:17px;color:#196B7A;text-align:center;margin-bottom:10px;font-weight:800;">PROJECT AGREEMENT</h2>
        <p class="policy-text">This Project Agreement ("Agreement") is entered into on <strong>${dateStr}</strong> by and between <strong>Codeat Infotech</strong>, having its office at T-22 Anupam Amenity Center, Udhna Bus Depot, Surat - 394210 ("Company"), and <strong>${name}</strong>, Contact: ${contact} ("Client").</p>
        <p class="policy-text"><strong>1. Project Scope:</strong> The Company shall develop/deliver the project described as: <strong>${clientProjectName || '—'}</strong> as per mutually agreed specifications and timelines.</p>
        <p class="policy-text"><strong>2. Project Value &amp; Timeline:</strong> Total project value is <strong>${formatMoney(clientTotalValue)}</strong>. Start date: <strong>${formatDocDate(clientStartDate)}</strong>. Expected completion: <strong>${formatDocDate(clientEndDate)}</strong>.</p>
        <p class="policy-text"><strong>3. Payment Schedule:</strong></p>
        <ul class="policy-text" style="padding-left:20px;margin:6px 0;">
          <li><strong>30% (Advance):</strong> Payable at signing / project kick-off.</li>
          <li><strong>40% (On Half Completion):</strong> Payable upon mid-milestone demonstration.</li>
          <li><strong>30% (On Completion):</strong> Payable upon final delivery and Client acceptance.</li>
        </ul>
        <p class="policy-text">All payments are in Indian Rupees. Source code &amp; final deliverables transfer upon receipt of full payment.</p>
        <div class="signature-block"><div><div class="signature-line"></div><div class="signature-label">Signature of Client · <strong>${name}</strong></div></div><div style="text-align:right;"><div class="signature-line"></div><div class="signature-label">For Codeat Infotech · Authorized Signatory / Stamp</div></div></div>
      `;
    }

    if (cat === 'agreement' && sub === 'employee') {
      return `
        ${refHtml}
        <h2 style="font-size:17px;color:#196B7A;text-align:center;margin-bottom:10px;font-weight:800;">EMPLOYMENT AGREEMENT</h2>
        <p class="policy-text">This Employment Agreement is entered into on <strong>${dateStr}</strong> between <strong>Codeat Infotech</strong>, T-22 Anupam Amenity Center, Udhna Bus Depot, Surat - 394210 ("Company"), and <strong>${name}</strong> ("Employee").</p>
        <p class="policy-text"><strong>1. Designation &amp; Role:</strong> Appointed as <strong>${empDesignation || '—'}</strong>, performing duties assigned by the Company.</p>
        <p class="policy-text"><strong>2. Joining Date:</strong> Effective from <strong>${formatDocDate(empJoiningDate)}</strong>.</p>
        <p class="policy-text"><strong>3. Probation:</strong> Probation period of <strong>${empProbationMonths || '3'} month(s)</strong>, subject to review and written confirmation.</p>
        <p class="policy-text"><strong>4. Bond Period:</strong> The Employee agrees to serve the Company for a minimum period of <strong>${empBondYears || '1'} year(s)</strong> from joining date.</p>
        <p class="policy-text"><strong>5. Compensation:</strong> Salary / CTC of <strong>${formatMoney(empSalary)}</strong>, paid as per Company payroll cycle.</p>
        <p class="policy-text"><strong>6. Confidentiality &amp; Conduct:</strong> The Employee shall maintain strict confidentiality of Company clients, code, and IP and follow company policies.</p>
        <div class="signature-block"><div><div class="signature-line"></div><div class="signature-label">Signature of Employee · <strong>${name}</strong></div></div><div style="text-align:right;"><div class="signature-line"></div><div class="signature-label">For Codeat Infotech · Authorized Signatory / Stamp</div></div></div>
      `;
    }

    if (cat === 'agreement' && sub === 'intern') {
      return `
        ${refHtml}
        <h2 style="font-size:17px;color:#196B7A;text-align:center;margin-bottom:10px;font-weight:800;">INTERNSHIP AGREEMENT</h2>
        <p class="policy-text">This Internship Agreement is entered into on <strong>${dateStr}</strong> between <strong>Codeat Infotech</strong>, Surat ("Company"), and <strong>${name}</strong> ("Intern").</p>
        <p class="policy-text"><strong>1. Internship Details:</strong> Internship in <strong>${internName || '—'}</strong> for a duration of <strong>${internDuration || '—'}</strong>. Period: <strong>${internStartEnd || '—'}</strong>.</p>
        <p class="policy-text"><strong>2. Fee &amp; Stipend:</strong> Total fee payable is <strong>${formatMoney(internTotalAmount)}</strong>.${internStipend ? ` Stipend of <strong>${formatMoney(internStipend)}</strong> as per policy.` : ''}</p>
        <p class="policy-text"><strong>3. Payment Terms:</strong> 50% Advance at joining, 50% Balance after half duration. Certificate &amp; release letter require full settlement.</p>
        <p class="policy-text"><strong>4. Conduct &amp; Certificate:</strong> Upon sincere completion of assigned tasks and full fee settlement, an internship completion certificate shall be issued.</p>
        <div class="signature-block"><div><div class="signature-line"></div><div class="signature-label">Signature of Intern · <strong>${name}</strong></div></div><div style="text-align:right;"><div class="signature-line"></div><div class="signature-label">For Codeat Infotech · Authorized Signatory / Stamp</div></div></div>
      `;
    }

    if (cat === 'agreement' && sub === 'course') {
      return `
        ${refHtml}
        <h2 style="font-size:17px;color:#196B7A;text-align:center;margin-bottom:10px;font-weight:800;">FEE POLICY AGREEMENT (COURSE STUDENT)</h2>
        <p class="policy-text">Made on <strong>${dateStr}</strong> between <strong>Codeat Infotech</strong> ("Company") and <strong>${name}</strong> (Contact: ${contact}) ("Trainee").</p>
        <p class="policy-text"><strong>Course:</strong> ${courseName || '—'} | <strong>Duration:</strong> ${courseDuration || '—'} | <strong>Total Fee:</strong> ${formatMoney(courseFee)} | <strong>Start:</strong> ${formatDocDate(courseStartDate)} | <strong>End:</strong> ${formatDocDate(courseEndDate)}</p>
        <ol class="policy-text" style="padding-left:20px;margin:8px 0;">
          <li>Any person who enrolls in a course at Codeat Infotech is required to pay the <strong>full agreed fees</strong>.</li>
          <li>This obligation applies whether the Trainee completes the course or discontinues during the agreed duration.</li>
          <li>No certificate, completion letter, or release shall be issued until full fee payment has been received.</li>
          <li>The Trainee has read, understood, and voluntarily agrees to this Fee Policy.</li>
        </ol>
        <div class="signature-block"><div><div class="signature-line"></div><div class="signature-label">Signature of Student · <strong>${name}</strong></div></div><div style="text-align:right;"><div class="signature-line"></div><div class="signature-label">For Codeat Infotech · Authorized Signatory / Stamp</div></div></div>
      `;
    }

    if (cat === 'offer') {
      return `
        ${refHtml}
        <h2 style="font-size:17px;color:#196B7A;text-align:center;margin-bottom:10px;font-weight:800;">OFFER LETTER</h2>
        <p class="policy-text">Dear <strong>${name}</strong>,</p>
        <p class="policy-text">We are pleased to offer you the position of <strong>${offerPosition || '—'}</strong> at <strong>Codeat Infotech</strong>. We believe your skills and experience will be a valuable addition to our team.</p>
        <p class="policy-text"><strong>1. Position:</strong> Designated as <strong>${offerPosition || '—'}</strong>, reporting per organizational structure.</p>
        <p class="policy-text"><strong>2. Joining Date:</strong> Your date of joining shall be <strong>${formatDocDate(offerJoiningDate)}</strong>.</p>
        <p class="policy-text"><strong>3. Compensation:</strong> ${offerSalary ? `Salary / CTC of <strong>${formatMoney(offerSalary)}</strong> per month/annum, paid per Company payroll cycle.` : 'Compensation shall be as mutually agreed and detailed in your appointment letter / company payroll policy.'}</p>
        <p class="policy-text"><strong>4. Other Terms:</strong> ${offerTerms || 'Your employment will be governed by Company policies including probation, confidentiality, and code of conduct.'}</p>
        <p class="policy-text">Please confirm your acceptance by signing below. We look forward to welcoming you to Codeat Infotech.</p>
        <div class="signature-block"><div><div class="signature-line"></div><div class="signature-label">Candidate Acceptance · <strong>${name}</strong></div></div><div style="text-align:right;"><div class="signature-line"></div><div class="signature-label">For Codeat Infotech · Authorized Signatory / Stamp</div></div></div>
      `;
    }

    if (cat === 'experience') {
      return `
        ${refHtml}
        <h2 style="font-size:17px;color:#196B7A;text-align:center;margin-bottom:6px;font-weight:800;">EXPERIENCE LETTER</h2>
        <p style="text-align:center;font-size:12px;color:#64748b;margin-bottom:14px;">To Whom It May Concern</p>
        <p class="policy-text">This is to certify that <strong>Mr./Ms. ${name}</strong> was in the employment of <strong>Codeat Infotech</strong>, having its registered office at T-22 Anupam Amenity Center, Udhna Bus Depot, Surat - 394210, Gujarat, India.</p>
        <p class="policy-text">During their tenure, <strong>${name}</strong> held the position of <strong>${expDesignation || '—'}</strong> from <strong>${formatDocDate(expFromDate)}</strong> to <strong>${formatDocDate(expToDate)}</strong>.</p>
        <p class="policy-text">${expSummary || `In the capacity of ${expDesignation || 'their role'}, the employee handled assigned technical projects and deliverables, demonstrated diligence in meeting deadlines, and maintained professional conduct.`}</p>
        <p class="policy-text">We found ${name} sincere, responsible, and dedicated. They were relieved after completing due formalities. We wish them every success in their future endeavours.</p>
        <div class="signature-block"><div></div><div style="text-align:right;"><div class="signature-line"></div><div class="signature-label">For Codeat Infotech · Authorized Signatory / Stamp</div></div></div>
      `;
    }

    return `
      <div style="text-align:center;margin-bottom:18px;">
        <h2 style="font-size:24px;color:#196B7A;margin-bottom:4px;letter-spacing:1.5px;font-weight:800;">CERTIFICATE</h2>
        <p style="font-size:14px;color:#475569;">Of Completion / Achievement</p>
      </div>
      <p style="text-align:center;margin:14px 0 6px;font-size:15px;">This is to certify that</p>
      <p style="text-align:center;font-size:22px;font-weight:800;margin:6px 0 14px;color:#0f172a;">${name}</p>
      <p style="text-align:center;margin-bottom:6px;font-size:15px;">has successfully completed the training programme / course entitled</p>
      <p style="text-align:center;font-size:18px;font-weight:700;margin:8px 0 14px;color:#196B7A;">"${certTopic || '—'}"</p>
      <p style="text-align:center;font-size:15px;">conducted by <strong>Codeat Infotech</strong>, Surat.</p>
      <p style="text-align:center;margin:14px 0;font-size:15px;">Duration: <strong>${certDuration || '—'}</strong> · Completed on: <strong>${formatDocDate(certDate)}</strong></p>
      <p style="text-align:center;margin:14px auto;font-size:14px;line-height:1.75;max-width:92%;">During the programme, the candidate demonstrated diligence, technical proficiency, and commitment. We wish them great success in their future endeavours.</p>
      <p style="text-align:center;margin-top:16px;font-size:14px;">Place: Surat &nbsp; | &nbsp; Date: ${formatDocDate(certDate)}</p>
      <div class="signature-block" style="margin-top:24px;"><div></div><div style="text-align:right;"><div class="signature-line"></div><div class="signature-label">For Codeat Infotech · Authorized Signatory / Stamp</div></div></div>
    `;
  };

  const updateWordCount = () => {
    const text = Object.values(pageRefs.current)
      .filter(Boolean)
      .map((el) => el.innerText || '')
      .join(' ')
      .trim();
    const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
    setWordCount({ words, chars: text.length });
  };

  const syncDomToPages = (nextPages) => {
    setTimeout(() => {
      nextPages.forEach((p) => {
        if (pageRefs.current[p.id]) {
          pageRefs.current[p.id].innerHTML = p.html;
        }
      });
      updateWordCount();
    }, 30);
  };

  const loadPresetInStudio = (cat, sub = 'client') => {
    setDocCategory(cat);
    setAgreementSubType(sub);
    const html = buildDocumentHtml(cat, sub);
    const nextPages = [{ id: 1, html }];
    setPages(nextPages);
    setActivePageIndex(0);
    setDocTitle(cat === 'blank' ? 'Codeat Infotech Official Letterhead' : `${cat.toUpperCase()} - ${personName || 'Draft'}`);
    setMode('studio');
    syncDomToPages(nextPages);
  };

  const handleGenerate = (e) => {
    e.preventDefault();
    const html = buildDocumentHtml();
    const nextPages = [{ id: 1, html }];
    setPages(nextPages);
    setActivePageIndex(0);
    setDocTitle(`${docCategory.toUpperCase()} - ${personName || 'Document'}`);
    setMode('studio');
    syncDomToPages(nextPages);
  };

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount) {
      try { savedSelRef.current = sel.getRangeAt(0).cloneRange(); } catch {}
    }
  };

  const restoreSelection = () => {
    const targetEl = pageRefs.current[pages[activePageIndex]?.id];
    if (savedSelRef.current) {
      try {
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(savedSelRef.current);
      } catch {}
    }
    targetEl?.focus();
  };

  const execCmd = (cmd, val = null) => {
    restoreSelection();
    document.execCommand(cmd, false, val);
    updateWordCount();
  };

  const insertDualSignatureBlock = () => {
    execCmd(
      'insertHTML',
      `<div class="signature-block"><div><div class="signature-line"></div><div class="signature-label">${leftSignLabel || 'Accepted By'}</div></div><div style="text-align:right;"><div class="signature-line"></div><div class="signature-label">${rightSignLabel || 'For Codeat Infotech'}</div></div></div>`
    );
  };

  const insertTable = () => {
    execCmd(
      'insertHTML',
      '<table style="width:100%;border-collapse:collapse;margin:10px 0;"><tr><th style="border:1px solid #334155;padding:6px 10px;background:#f1f5f9;text-align:left;">Item</th><th style="border:1px solid #334155;padding:6px 10px;background:#f1f5f9;text-align:left;">Details</th></tr><tr><td style="border:1px solid #334155;padding:6px 10px;">&nbsp;</td><td style="border:1px solid #334155;padding:6px 10px;">&nbsp;</td></tr></table>'
    );
  };

  const insertTodayDate = () => {
    execCmd('insertText', formatDocDate(new Date().toISOString().split('T')[0]));
  };

  const handleInsertInlineImage = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      execCmd('insertHTML', `<img src="${r.result}" alt="Embedded" style="max-width:220px;height:auto;margin:6px 0;border-radius:4px;" />`);
    };
    r.readAsDataURL(f);
    e.target.value = '';
  };

  const addPage = () => {
    const newId = Date.now();
    const next = [...pages, { id: newId, html: '<p><br></p>' }];
    setPages(next);
    setActivePageIndex(next.length - 1);
    setTimeout(() => {
      if (pageRefs.current[newId]) pageRefs.current[newId].innerHTML = '<p><br></p>';
    }, 30);
  };

  const removePage = (id) => {
    if (pages.length <= 1) return;
    setPages((prev) => prev.filter((p) => p.id !== id));
    setOverlays((prev) => prev.filter((s) => s.pageId !== id));
    setActivePageIndex(0);
  };

  const addOverlayToPage = (src, kind = 'stamp', customPageId = null, customX = null, customY = null) => {
    const pageId = customPageId || pages[activePageIndex]?.id || pages[0].id;
    const id = Date.now() + Math.random();
    const defaultWidth = kind === 'signature' ? 170 : 135;
    // Place cleanly in the right-hand Authorized Signatory zone above the footer wave
    const x = customX != null ? Math.max(10, Math.min(A4_PX_W - 80, customX)) : (kind === 'signature' ? 545 : 495);
    const y = customY != null ? Math.max(10, Math.min(A4_PX_H - 190, customY)) : (kind === 'signature' ? 765 : 745);
    setOverlays((prev) => [
      ...prev,
      { id, pageId, kind, src, x, y, width: defaultWidth, rotation: 0, opacity: 1 },
    ]);
    setSelectedOverlayId(id);
  };

  const updateSelectedOverlay = (patch) => {
    if (!selectedOverlayId) return;
    setOverlays((prev) => prev.map((o) => (o.id === selectedOverlayId ? { ...o, ...patch } : o)));
  };

  const selectedOverlay = overlays.find((o) => o.id === selectedOverlayId) || null;

  const handleCustomStampUpload = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const src = String(r.result);
      setAvailableStamps((prev) => [...prev, { id: `custom_${Date.now()}`, label: f.name.slice(0, 14), src }]);
      addOverlayToPage(src, 'stamp');
    };
    r.readAsDataURL(f);
    e.target.value = '';
  };

  const handleCustomSignatureUpload = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => addOverlayToPage(String(r.result), 'signature');
    r.readAsDataURL(f);
    e.target.value = '';
  };

  // Signature Pad Drawing
  const getCanvasPoint = (e) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startSigDraw = (e) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const pt = getCanvasPoint(e);
    isDrawingRef.current = true;
    ctx.strokeStyle = sigPenColor;
    ctx.lineWidth = sigPenWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
  };

  const moveSigDraw = (e) => {
    if (!isDrawingRef.current) return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const pt = getCanvasPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const endSigDraw = () => {
    isDrawingRef.current = false;
  };

  const clearSigCanvas = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
  };

  const placeDrawnSignature = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const hasInk = pixels.some((v, idx) => idx % 4 === 3 && v > 0);
    if (!hasInk) {
      toast.error('Please draw a signature first');
      return;
    }
    addOverlayToPage(canvas.toDataURL('image/png'), 'signature');
    toast.success('Drawn signature placed on A4');
  };

  const placeTypedSignature = () => {
    const name = typedSigName.trim();
    if (!name) { toast.error('Enter signatory name'); return; }
    const c = document.createElement('canvas');
    c.width = 480;
    c.height = 170;
    const ctx = c.getContext('2d');
    const styleCfg = SIGN_STYLES.find((s) => s.id === typedSigStyle) || SIGN_STYLES[0];
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = sigPenColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = styleCfg.font;
    ctx.fillText(name, 240, typedSigTitle.trim() ? 70 : 88);
    if (typedSigTitle.trim()) {
      ctx.font = '600 18px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillStyle = '#475569';
      ctx.fillText(typedSigTitle.trim(), 240, 128);
    }
    addOverlayToPage(c.toDataURL('image/png'), 'signature');
    toast.success('Typed signature placed on A4');
  };

  const handleReplaceAll = () => {
    if (!findText) return;
    let count = 0;
    pages.forEach((p) => {
      const el = pageRefs.current[p.id];
      if (!el) return;
      const re = new RegExp(findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      if (re.test(el.innerHTML)) {
        el.innerHTML = el.innerHTML.replace(re, replaceText);
        count++;
      }
    });
    updateWordCount();
    toast.success(count ? 'Replaced across document' : 'No match found');
  };

  const handlePrintA4 = () => {
    setSelectedOverlayId(null);
    setTimeout(() => window.print(), 80);
  };

  const handleSaveToArchive = async () => {
    const combinedPages = pages.map((p) => ({
      id: p.id,
      html: pageRefs.current[p.id]?.innerHTML ?? p.html,
    }));
    setSavingDoc(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/letterhead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          docCategory,
          subType: docCategory === 'agreement' ? agreementSubType : null,
          title: docTitle || `${docCategory} - ${personName || 'Document'}`,
          personName,
          contactNumber,
          docDate,
          contentHtml: combinedPages[0]?.html || '',
          stamps: overlays,
          meta: {
            pages: combinedPages,
            watermarkOpacity,
            bodyMarginPreset,
            bodyLineHeight,
            bodyFontPx,
            showHeaderContact,
          },
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Document saved to archive!');
        const dRes = await fetch('/api/letterhead', { headers: { Authorization: `Bearer ${token}` } });
        const dData = await dRes.json();
        if (dData.success) setSavedDocs(dData.documents || []);
      } else toast.error(data.error || 'Failed to save');
    } catch {
      toast.error('Network error');
    } finally {
      setSavingDoc(false);
    }
  };

  const loadArchivedDoc = (doc) => {
    setDocCategory(doc.docCategory);
    setAgreementSubType(doc.subType || 'client');
    setPersonName(doc.personName || '');
    setContactNumber(doc.contactNumber || '');
    setDocTitle(doc.title);
    const loadedPages = doc.meta?.pages?.length ? doc.meta.pages : [{ id: 1, html: doc.contentHtml }];
    setPages(loadedPages);
    setOverlays((doc.stamps || []).map((s) => ({ rotation: 0, opacity: 1, kind: 'stamp', ...s })));
    if (doc.meta?.watermarkOpacity != null) setWatermarkOpacity(doc.meta.watermarkOpacity);
    if (doc.meta?.bodyMarginPreset) setBodyMarginPreset(doc.meta.bodyMarginPreset);
    if (doc.meta?.bodyLineHeight) setBodyLineHeight(doc.meta.bodyLineHeight);
    if (doc.meta?.bodyFontPx) setBodyFontPx(doc.meta.bodyFontPx);
    if (doc.meta?.showHeaderContact != null) setShowHeaderContact(doc.meta.showHeaderContact);
    setSelectedOverlayId(null);
    setActivePageIndex(0);
    setMode('studio');
    syncDomToPages(loadedPages);
  };

  const deleteArchivedDoc = async (id) => {
    if (!confirm('Delete this saved document?')) return;
    const token = localStorage.getItem('token');
    const res = await fetch(`/api/letterhead/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    if (data.success) {
      toast.success('Deleted');
      setSavedDocs((prev) => prev.filter((d) => d.id !== id));
    }
  };

  // Bottom padding >= 170px ensures body & signature blocks never overlap the 183px wave footer
  const bodyPaddingStyle =
    bodyMarginPreset === 'compact' ? '18px 36px 168px' :
    bodyMarginPreset === 'wide' ? '30px 56px 180px' : '24px 48px 172px';

  if (loading || !user) return <LogoLoader />;

  return (
    <Layout user={user}>
      <link href="https://fonts.googleapis.com/css2?family=K2D:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      <style>{`
        .lh-paper {
          width: 210mm;
          height: 297mm;
          background: #ffffff;
          color: #1e293b;
          box-shadow: 0 12px 38px rgba(15, 23, 42, 0.14);
          position: relative;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          font-family: 'K2D', 'Plus Jakarta Sans', 'Segoe UI', sans-serif;
          box-sizing: border-box;
        }
        .lh-paper.lh-drop-active {
          outline: 2px dashed #196B7A;
          outline-offset: -4px;
        }
        .lh-paper .policy-text { margin-bottom: 10px; text-align: justify; font-size: 13px; line-height: 1.62; }
        .lh-paper .signature-block { margin-top: 20px; padding-top: 12px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; gap: 24px; }
        .lh-paper .signature-line { border-bottom: 1px solid #0f172a; min-width: 185px; height: 26px; margin-top: 14px; }
        .lh-paper .signature-label { font-size: 11px; color: #64748b; margin-top: 4px; }
        .lh-studio-wrap input.lh-mini,
        .lh-studio-wrap select.lh-mini {
          min-height: 32px !important;
          padding: 4px 10px !important;
          font-size: 12px !important;
          border-radius: 0.6rem !important;
        }
        @media print {
          @page { size: 210mm 297mm; margin: 0; }
          .lh-tray {
            background: transparent !important;
            border: none !important;
            border-radius: 0 !important;
            padding: 0 !important;
            margin: 0 !important;
            min-height: 0 !important;
            overflow: visible !important;
          }
          .lh-scale-shell {
            width: 210mm !important;
            height: auto !important;
            overflow: visible !important;
            margin: 0 auto !important;
          }
          #lhPrintContainer {
            position: static !important;
            width: 210mm !important;
            margin: 0 auto !important;
            padding: 0 !important;
            gap: 0 !important;
            transform: none !important;
          }
          #lhPrintContainer > * + * {
            margin-top: 0 !important;
          }
          .lh-paper {
            width: 210mm !important;
            height: 296.8mm !important;
            margin: 0 !important;
            box-shadow: none !important;
            outline: none !important;
            border: none !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            page-break-after: always !important;
            break-after: page !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .lh-paper:last-child {
            page-break-after: auto !important;
            break-after: auto !important;
          }
          .lh-overlay-ring { outline: none !important; background: transparent !important; }
          .lh-stamp-ctrl, .lh-page-badge { display: none !important; }
          .lh-no-bg .lh-bg-only { display: none !important; }
        }
      `}</style>

      <div className="lh-studio-wrap space-y-4 animate-fadeIn">
        {/* Top Feature Switcher Card */}
        <div className="no-print erp-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#0f172a] p-1.5 flex items-center justify-center flex-shrink-0">
              <img src="/letterhead/top.png" alt="Codeat" className="w-full h-full object-contain" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 truncate">
                Official A4 Letterhead &amp; Document Suite
              </h1>
              <p className="text-xs text-slate-500 truncate">
                Authentic 210×297mm Codeat Letterhead · Stamps &amp; Signatures · Fit-to-Page A4 Print
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMode('studio')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${mode === 'studio' ? 'btn-primary' : 'btn-secondary'}`}
            >
              A4 Letterhead Studio
            </button>
            <button
              type="button"
              onClick={() => setMode('builder')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${mode === 'builder' ? 'btn-primary' : 'btn-secondary'}`}
            >
              Document Generator
            </button>
            <button
              type="button"
              onClick={() => setMode('archive')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${mode === 'archive' ? 'btn-primary' : 'btn-secondary'}`}
            >
              Saved ({savedDocs.length})
            </button>
          </div>
        </div>

        {/* MODE 1: ORIGINAL A4 LETTERHEAD STUDIO */}
        {mode === 'studio' && (
          <div className="space-y-4">
            {/* Top Sticky Writing & Print Ribbon Above A4 Sheet */}
            <div className="no-print erp-card p-3 flex flex-wrap items-center gap-2 text-xs">
              <input
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                className="input-field lh-mini w-44 sm:w-56 font-semibold"
                placeholder="Document title..."
              />

              <div className="h-6 w-px bg-slate-200 hidden sm:block" />

              {/* Formatting Controls */}
              <div className="flex flex-wrap items-center gap-1" onMouseDown={(e) => { saveSelection(); if (e.target.closest('button')) e.preventDefault(); }}>
                <select value={fontFamily} onChange={(e) => { setFontFamily(e.target.value); execCmd('fontName', e.target.value); }} className="input-field lh-mini w-28">
                  <option value="K2D">K2D</option>
                  <option value="Plus Jakarta Sans">Jakarta</option>
                  <option value="Inter">Inter</option>
                  <option value="Arial">Arial</option>
                  <option value="Times New Roman">Times</option>
                  <option value="Georgia">Georgia</option>
                </select>
                <select value={fontSize} onChange={(e) => { setFontSize(e.target.value); execCmd('fontSize', e.target.value); }} className="input-field lh-mini w-20">
                  <option value="1">10px</option>
                  <option value="2">12px</option>
                  <option value="3">14px</option>
                  <option value="4">16px</option>
                  <option value="5">20px</option>
                  <option value="6">24px</option>
                </select>

                <button type="button" onClick={() => execCmd('bold')} className="px-2.5 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 font-extrabold text-slate-800" title="Bold">B</button>
                <button type="button" onClick={() => execCmd('italic')} className="px-2.5 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 italic font-bold text-slate-800" title="Italic">I</button>
                <button type="button" onClick={() => execCmd('underline')} className="px-2.5 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 underline font-bold text-slate-800" title="Underline">U</button>
                <input type="color" value={textColor} onChange={(e) => { setTextColor(e.target.value); execCmd('foreColor', e.target.value); }} className="w-8 h-8 rounded-lg border border-slate-300 cursor-pointer p-0.5 bg-white" title="Text Color" />

                <button type="button" onClick={() => execCmd('justifyLeft')} className="px-2 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 font-medium">Left</button>
                <button type="button" onClick={() => execCmd('justifyCenter')} className="px-2 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 font-medium">Center</button>
                <button type="button" onClick={() => execCmd('justifyRight')} className="px-2 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 font-medium">Right</button>
                <button type="button" onClick={() => execCmd('justifyFull')} className="px-2 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 font-medium">Justify</button>
                <button type="button" onClick={() => execCmd('insertUnorderedList')} className="px-2 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 font-medium">• List</button>
                <button type="button" onClick={() => execCmd('insertOrderedList')} className="px-2 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 font-medium">1. List</button>
                <button type="button" onClick={insertTodayDate} className="px-2.5 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 font-medium">Date</button>
                <button type="button" onClick={insertTable} className="px-2.5 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 font-medium">+ Table</button>
                <label className="px-2.5 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 font-medium inline-flex items-center cursor-pointer">
                  + Photo
                  <input type="file" accept="image/*" onChange={handleInsertInlineImage} className="hidden" />
                </label>
                <button type="button" onClick={() => setShowFind((p) => !p)} className="px-2.5 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 font-medium">Find</button>
              </div>

              {/* Right Zoom & Print Actions */}
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <select value={zoomMode} onChange={(e) => setZoomMode(e.target.value)} className="input-field lh-mini w-32">
                  <option value="auto">Fit ({Math.round(autoScale * 100)}%)</option>
                  <option value="0.65">65%</option>
                  <option value="0.75">75%</option>
                  <option value="0.85">85%</option>
                  <option value="1">100%</option>
                </select>
                <button type="button" onClick={addPage} className="px-2.5 h-8 rounded-lg bg-teal-50 text-[#196B7A] border border-teal-200 font-bold hover:bg-teal-100">
                  + Page
                </button>
                <button type="button" onClick={handleSaveToArchive} disabled={savingDoc} className="btn-secondary py-1.5 px-3 min-h-[34px] text-xs">
                  {savingDoc ? 'Saving...' : 'Save'}
                </button>
                <button type="button" onClick={handlePrintA4} className="btn-primary py-1.5 px-3.5 min-h-[34px] text-xs">
                  Print Fit A4 / PDF
                </button>
              </div>

              {showFind && (
                <div className="w-full pt-2 mt-1 border-t border-slate-200 flex flex-wrap items-center gap-2">
                  <input value={findText} onChange={(e) => setFindText(e.target.value)} placeholder="Find text..." className="input-field lh-mini w-44" />
                  <input value={replaceText} onChange={(e) => setReplaceText(e.target.value)} placeholder="Replace with..." className="input-field lh-mini w-44" />
                  <button type="button" onClick={handleReplaceAll} className="btn-primary py-1.5 px-3 min-h-[32px] text-xs">Replace All</button>
                  <span className="text-[11px] text-slate-500 ml-auto">Words: <strong>{wordCount.words}</strong> · Pages: <strong>{pages.length}</strong></span>
                </div>
              )}
            </div>

            <div className="flex flex-col xl:flex-row gap-4 items-start">
              {/* Left Compact Customizer Sidebar */}
              <aside className="no-print w-full xl:w-72 flex-shrink-0 erp-card overflow-hidden">
                <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50 text-[11px] font-bold">
                  {[
                    { id: 'setup', label: 'Page Setup' },
                    { id: 'stamps', label: 'Stamps' },
                    { id: 'signature', label: 'Signatures' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSideTab(t.id)}
                      className={`py-2.5 border-b-2 transition ${
                        sideTab === t.id ? 'border-[#196B7A] bg-white text-[#196B7A]' : 'border-transparent text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="p-4 space-y-4 text-xs">
                  {/* TAB 1: PAGE & TEMPLATE SETUP */}
                  {sideTab === 'setup' && (
                    <div className="space-y-3.5">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Quick Template Reset</label>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button type="button" onClick={() => loadPresetInStudio('blank')} className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-800 font-semibold border border-slate-200 text-left">Blank Letterhead</button>
                          <button type="button" onClick={() => loadPresetInStudio('offer')} className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-800 font-semibold border border-slate-200 text-left">Offer Letter</button>
                          <button type="button" onClick={() => loadPresetInStudio('experience')} className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-800 font-semibold border border-slate-200 text-left">Experience</button>
                          <button type="button" onClick={() => loadPresetInStudio('certificate')} className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-800 font-semibold border border-slate-200 text-left">Certificate</button>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-200 space-y-2.5">
                        <p className="font-bold text-slate-700">A4 Sheet Customization</p>
                        <label className="flex items-center gap-2 text-slate-700 font-medium cursor-pointer">
                          <input type="checkbox" checked={printWithoutBg} onChange={(e) => setPrintWithoutBg(e.target.checked)} className="accent-[#196B7A]" />
                          Pre-printed Paper (Hide Header/Footer BG)
                        </label>
                        <label className="flex items-center gap-2 text-slate-700 font-medium cursor-pointer">
                          <input type="checkbox" checked={showHeaderContact} onChange={(e) => setShowHeaderContact(e.target.checked)} className="accent-[#196B7A]" />
                          Show Header Phone &amp; Address
                        </label>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 mb-1">Margins</label>
                            <select value={bodyMarginPreset} onChange={(e) => setBodyMarginPreset(e.target.value)} className="input-field lh-mini">
                              <option value="compact">Compact</option>
                              <option value="standard">Standard</option>
                              <option value="wide">Wide</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-500 mb-1">Line Spacing</label>
                            <select value={bodyLineHeight} onChange={(e) => setBodyLineHeight(parseFloat(e.target.value))} className="input-field lh-mini">
                              <option value={1.45}>Tight (1.45)</option>
                              <option value={1.65}>Normal (1.65)</option>
                              <option value={1.85}>Relaxed (1.85)</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-[10px] font-semibold text-slate-500 mb-1">
                            <span>Default Text Size</span>
                            <span>{bodyFontPx}px</span>
                          </div>
                          <input type="range" min={11.5} max={16} step={0.5} value={bodyFontPx} onChange={(e) => setBodyFontPx(parseFloat(e.target.value))} className="w-full accent-[#196B7A]" />
                        </div>

                        <div>
                          <div className="flex justify-between text-[10px] font-semibold text-slate-500 mb-1">
                            <span>Watermark Opacity</span>
                            <span>{Math.round(watermarkOpacity * 100)}%</span>
                          </div>
                          <input type="range" min={0} max={0.3} step={0.02} value={watermarkOpacity} onChange={(e) => setWatermarkOpacity(parseFloat(e.target.value))} className="w-full accent-[#196B7A]" />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: STAMPS */}
                  {sideTab === 'stamps' && (
                    <div className="space-y-3">
                      <p className="font-bold text-[#196B7A]">Drag onto A4 or Click to Place</p>
                      <div className="grid grid-cols-3 gap-2">
                        {availableStamps.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData('application/x-codeat-overlay', JSON.stringify({ src: st.src, kind: 'stamp' }));
                            }}
                            onClick={() => addOverlayToPage(st.src, 'stamp')}
                            className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:border-[#196B7A] hover:bg-teal-50/40 flex flex-col items-center justify-between gap-1 transition cursor-grab active:cursor-grabbing"
                          >
                            <img src={st.src} alt={st.label} className="h-11 object-contain pointer-events-none" />
                            <span className="text-[10px] leading-tight font-semibold text-slate-700 text-center">{st.label}</span>
                          </button>
                        ))}
                      </div>
                      <label className="block text-center py-2 rounded-xl border border-dashed border-[#196B7A]/40 text-[#196B7A] font-semibold cursor-pointer hover:bg-teal-50">
                        + Upload Custom Stamp PNG
                        <input type="file" accept="image/*" onChange={handleCustomStampUpload} className="hidden" />
                      </label>
                    </div>
                  )}

                  {/* TAB 3: SIGNATURES */}
                  {sideTab === 'signature' && (
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-700">Ink:</span>
                          {['#0f172a', '#196B7A', '#1d4ed8'].map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setSigPenColor(c)}
                              className={`w-5 h-5 rounded-full border-2 ${sigPenColor === c ? 'border-slate-900 scale-110' : 'border-slate-300'}`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                        <select value={sigPenWidth} onChange={(e) => setSigPenWidth(parseFloat(e.target.value))} className="input-field lh-mini w-24">
                          <option value={1.8}>Thin</option>
                          <option value={2.5}>Medium</option>
                          <option value={3.8}>Bold</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-700">Draw Signature</span>
                          <button type="button" onClick={clearSigCanvas} className="text-[11px] font-semibold text-rose-600 hover:underline">Clear</button>
                        </div>
                        <canvas
                          ref={sigCanvasRef}
                          width={250}
                          height={90}
                          onMouseDown={startSigDraw}
                          onMouseMove={moveSigDraw}
                          onMouseUp={endSigDraw}
                          onMouseLeave={endSigDraw}
                          onTouchStart={startSigDraw}
                          onTouchMove={moveSigDraw}
                          onTouchEnd={endSigDraw}
                          className="w-full h-22 rounded-xl border border-slate-300 bg-slate-50 cursor-crosshair touch-none"
                        />
                        <button type="button" onClick={placeDrawnSignature} className="btn-primary w-full py-2 min-h-[34px] text-[11px]">
                          Place Drawn Signature on A4
                        </button>
                      </div>

                      <div className="pt-2.5 border-t border-slate-200 space-y-2">
                        <p className="font-bold text-slate-700">Typed Digital Signature</p>
                        <input value={typedSigName} onChange={(e) => setTypedSigName(e.target.value)} className="input-field lh-mini" placeholder="Signatory Name" />
                        <input value={typedSigTitle} onChange={(e) => setTypedSigTitle(e.target.value)} className="input-field lh-mini" placeholder="Designation (optional)" />
                        <select value={typedSigStyle} onChange={(e) => setTypedSigStyle(e.target.value)} className="input-field lh-mini">
                          {SIGN_STYLES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                        </select>
                        <button type="button" onClick={placeTypedSignature} className="btn-secondary w-full py-2 min-h-[34px] text-[11px]">
                          Place Typed Signature on A4
                        </button>
                      </div>

                      <label className="block text-center py-2 rounded-xl border border-dashed border-[#196B7A]/40 text-[#196B7A] font-semibold cursor-pointer hover:bg-teal-50">
                        + Upload Signature PNG
                        <input type="file" accept="image/*" onChange={handleCustomSignatureUpload} className="hidden" />
                      </label>

                      <div className="pt-2.5 border-t border-slate-200 space-y-1.5" onMouseDown={(e) => { saveSelection(); if (e.target.closest('button')) e.preventDefault(); }}>
                        <p className="font-bold text-slate-700">Insert Signatory Footer Row</p>
                        <input value={leftSignLabel} onChange={(e) => setLeftSignLabel(e.target.value)} className="input-field lh-mini" placeholder="Left label" />
                        <input value={rightSignLabel} onChange={(e) => setRightSignLabel(e.target.value)} className="input-field lh-mini" placeholder="Right label" />
                        <button type="button" onClick={insertDualSignatureBlock} className="btn-secondary w-full py-2 min-h-[34px] text-[11px]">
                          + Insert Signatory Block
                        </button>
                      </div>
                    </div>
                  )}

                  {/* ACTIVE OVERLAY INSPECTOR (ALWAYS VISIBLE WHEN STAMP OR SIGNATURE IS SELECTED) */}
                  {selectedOverlay && (
                    <div className="pt-3 border-t border-slate-200 space-y-2 bg-teal-50/70 p-3 rounded-xl border border-teal-200">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#0f172a] capitalize">Selected {selectedOverlay.kind}</span>
                        <div className="flex gap-1.5">
                          <button type="button" onClick={() => addOverlayToPage(selectedOverlay.src, selectedOverlay.kind, selectedOverlay.pageId, selectedOverlay.x + 20, selectedOverlay.y + 20)} className="px-2 py-0.5 rounded bg-white border border-slate-300 text-[10px] font-bold">Copy</button>
                          <button type="button" onClick={() => { setOverlays((p) => p.filter((o) => o.id !== selectedOverlay.id)); setSelectedOverlayId(null); }} className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">Delete</button>
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] font-semibold text-slate-600">
                          <span>Size</span><span>{Math.round(selectedOverlay.width)}px</span>
                        </div>
                        <input type="range" min={50} max={280} value={selectedOverlay.width} onChange={(e) => updateSelectedOverlay({ width: Number(e.target.value) })} className="w-full accent-[#196B7A]" />
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] font-semibold text-slate-600">
                          <span>Rotate</span>
                          <button type="button" onClick={() => updateSelectedOverlay({ rotation: 0 })} className="text-[#196B7A] hover:underline">{selectedOverlay.rotation || 0}° (Reset)</button>
                        </div>
                        <input type="range" min={-180} max={180} value={selectedOverlay.rotation || 0} onChange={(e) => updateSelectedOverlay({ rotation: Number(e.target.value) })} className="w-full accent-[#196B7A]" />
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] font-semibold text-slate-600">
                          <span>Opacity</span><span>{Math.round((selectedOverlay.opacity ?? 1) * 100)}%</span>
                        </div>
                        <input type="range" min={0.3} max={1} step={0.05} value={selectedOverlay.opacity ?? 1} onChange={(e) => updateSelectedOverlay({ opacity: Number(e.target.value) })} className="w-full accent-[#196B7A]" />
                      </div>
                    </div>
                  )}
                </div>
              </aside>

              {/* Right: True A4 Canvas Preview Tray */}
              <div ref={trayRef} className="lh-tray flex-1 min-w-0 w-full overflow-x-auto bg-slate-200/80 border border-slate-300 rounded-2xl p-4 min-h-[76vh]">
                <div
                  className="lh-scale-shell mx-auto"
                  style={{
                    width: Math.round(A4_PX_W * effectiveZoom),
                    height: Math.round((A4_PX_H * pages.length + Math.max(0, pages.length - 1) * 24) * effectiveZoom),
                    overflow: 'hidden',
                  }}
                >
                  <div
                    id="lhPrintContainer"
                    style={{
                      width: A4_PX_W,
                      transform: `scale(${effectiveZoom})`,
                      transformOrigin: 'top left',
                    }}
                    className="space-y-6"
                  >
                    {pages.map((pg, idx) => (
                      <div
                        key={pg.id}
                        onClick={(e) => {
                          setActivePageIndex(idx);
                          if (!e.target.closest('.lh-overlay-item')) setSelectedOverlayId(null);
                        }}
                        onDragOver={(e) => { e.preventDefault(); setDragOverPageId(pg.id); }}
                        onDragLeave={() => setDragOverPageId(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragOverPageId(null);
                          const raw = e.dataTransfer.getData('application/x-codeat-overlay');
                          if (!raw) return;
                          try {
                            const { src, kind } = JSON.parse(raw);
                            const rect = e.currentTarget.getBoundingClientRect();
                            const x = (e.clientX - rect.left) / effectiveZoom - 65;
                            const y = (e.clientY - rect.top) / effectiveZoom - 45;
                            addOverlayToPage(src, kind, pg.id, x, y);
                          } catch {}
                        }}
                        className={`lh-paper ${printWithoutBg ? 'lh-no-bg' : ''} ${dragOverPageId === pg.id ? 'lh-drop-active' : ''} ${activePageIndex === idx ? 'ring-2 ring-[#196B7A]/40' : ''}`}
                      >
                        <div className="lh-page-badge no-print absolute top-2 right-3 z-30 flex items-center gap-2">
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                            Page {idx + 1} / {pages.length}
                          </span>
                          {pages.length > 1 && (
                            <button type="button" onClick={(e) => { e.stopPropagation(); removePage(pg.id); }} className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">
                              Remove
                            </button>
                          )}
                        </div>

                        {/* Draggable / Resizable / Rotatable Stamps & Signatures */}
                        {overlays.filter((s) => s.pageId === pg.id).map((ov) => {
                          const isSel = selectedOverlayId === ov.id;
                          return (
                            <div
                              key={ov.id}
                              className={`lh-overlay-item ${isSel ? 'lh-overlay-ring' : ''}`}
                              style={{
                                position: 'absolute',
                                left: ov.x,
                                top: ov.y,
                                width: ov.width,
                                zIndex: isSel ? 30 : 25,
                                cursor: 'move',
                                outline: isSel ? '1.5px dashed #196B7A' : 'none',
                                outlineOffset: 3,
                              }}
                              onClick={(ev) => {
                                ev.stopPropagation();
                                setSelectedOverlayId(ov.id);
                              }}
                              onMouseDown={(ev) => {
                                if (ev.target.closest('button')) return;
                                ev.preventDefault();
                                setSelectedOverlayId(ov.id);
                                const startX = ev.clientX;
                                const startY = ev.clientY;
                                const origX = ov.x;
                                const origY = ov.y;
                                const onMove = (m) => {
                                  const dx = (m.clientX - startX) / effectiveZoom;
                                  const dy = (m.clientY - startY) / effectiveZoom;
                                  setOverlays((prev) =>
                                    prev.map((item) => item.id === ov.id ? { ...item, x: origX + dx, y: origY + dy } : item)
                                  );
                                };
                                const onUp = () => {
                                  window.removeEventListener('mousemove', onMove);
                                  window.removeEventListener('mouseup', onUp);
                                };
                                window.addEventListener('mousemove', onMove);
                                window.addEventListener('mouseup', onUp);
                              }}
                            >
                              <img
                                src={ov.src}
                                alt={ov.kind}
                                draggable={false}
                                style={{
                                  width: '100%',
                                  height: 'auto',
                                  pointerEvents: 'none',
                                  opacity: ov.opacity ?? 1,
                                  transform: `rotate(${ov.rotation || 0}deg)`,
                                }}
                              />
                              {isSel && (
                                <div className="lh-stamp-ctrl flex justify-center gap-1 mt-1 bg-slate-900/90 px-1.5 py-0.5 rounded-md w-fit mx-auto shadow">
                                  <button type="button" onClick={() => setOverlays((p) => p.map((i) => i.id === ov.id ? { ...i, width: Math.max(50, i.width - 15) } : i))} className="px-1.5 text-white text-[10px] font-bold">-</button>
                                  <button type="button" onClick={() => setOverlays((p) => p.map((i) => i.id === ov.id ? { ...i, width: Math.min(280, i.width + 15) } : i))} className="px-1.5 text-white text-[10px] font-bold">+</button>
                                  <button type="button" onClick={() => setOverlays((p) => p.map((i) => i.id === ov.id ? { ...i, rotation: (i.rotation || 0) - 10 } : i))} className="px-1 text-cyan-300 text-[10px]">↺</button>
                                  <button type="button" onClick={() => setOverlays((p) => p.map((i) => i.id === ov.id ? { ...i, rotation: (i.rotation || 0) + 10 } : i))} className="px-1 text-cyan-300 text-[10px]">↻</button>
                                  <button type="button" onClick={() => { setOverlays((p) => p.filter((i) => i.id !== ov.id)); setSelectedOverlayId(null); }} className="px-1.5 text-rose-400 text-[10px] font-bold">×</button>
                                </div>
                              )}
                            </div>
                          );
                        })}

                        {/* Original Codeat Header */}
                        <header className="lh-bg-only" style={{ padding: '36px 48px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                            <img src="/letterhead/top.png" alt="Codeat Infotech" style={{ width: 68, height: 'auto', objectFit: 'contain' }} />
                            <div>
                              <div style={{ fontSize: 25, fontWeight: 800, color: '#196B7A', letterSpacing: 0.5, fontFamily: 'K2D, sans-serif' }}>CODEAT INFOTECH</div>
                              <div style={{ fontSize: 13.5, color: '#000', fontWeight: 500 }}>codeatinfotech.com</div>
                            </div>
                          </div>
                          {showHeaderContact && (
                            <div style={{ textAlign: 'right', fontSize: 11.5, color: '#000', lineHeight: 1.55 }}>
                              <b>+91 89808 71371 | +91 73598 17263</b><br />
                              codeatinfotech@gmail.com<br />
                              T-22 Anupam Amenity Center, Udhna Bus Depot, Surat - 394210
                            </div>
                          )}
                        </header>
                        <div className="lh-bg-only" style={{ height: 3, background: '#196B7A', margin: '8px 48px 0', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }} />
                        <div className="lh-bg-only" style={{ height: 2, background: '#35DDD0', margin: '3px 48px 0', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }} />

                        {/* Center Watermark */}
                        <div className="lh-bg-only" style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', width: 430, maxWidth: '82%', opacity: watermarkOpacity, pointerEvents: 'none', zIndex: 0 }}>
                          <img src="/letterhead/center.png" alt="" style={{ width: '100%', display: 'block' }} />
                        </div>

                        {/* Editable Body (bottom padding clears 183px wave footer) */}
                        <main style={{ flexGrow: 1, padding: bodyPaddingStyle, position: 'relative', zIndex: 5 }}>
                          <div
                            ref={(el) => { pageRefs.current[pg.id] = el; }}
                            contentEditable
                            suppressContentEditableWarning
                            onInput={updateWordCount}
                            onBlur={saveSelection}
                            style={{ outline: 'none', minHeight: '150mm', fontSize: bodyFontPx, lineHeight: bodyLineHeight, color: '#1e293b' }}
                            dangerouslySetInnerHTML={{ __html: pg.html }}
                          />
                        </main>

                        {/* Original Wave Footer */}
                        <footer className="lh-bg-only" style={{ width: '100%', position: 'absolute', bottom: 0, left: 0, right: 0, lineHeight: 0, pointerEvents: 'none' }}>
                          <img src="/letterhead/footer.png" alt="Footer" style={{ width: '100%', display: 'block', height: 'auto' }} />
                        </footer>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MODE 2: DOCUMENT GENERATOR */}
        {mode === 'builder' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={handleGenerate} className="lg:col-span-2 erp-card overflow-hidden">
              <div className="bg-gradient-to-r from-[#0f172a] to-[#196B7A] text-white px-6 py-4 font-bold text-sm">
                Official Document Generator — Agreements, Offer, Experience &amp; Certificates
              </div>
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Document Type *</label>
                    <select value={docCategory} onChange={(e) => setDocCategory(e.target.value)} className="input-field">
                      <option value="offer">Offer Letter</option>
                      <option value="agreement">Official Agreement</option>
                      <option value="experience">Experience Letter</option>
                      <option value="certificate">Completion Certificate</option>
                      <option value="blank">Blank Official Letterhead</option>
                    </select>
                  </div>
                  {docCategory === 'agreement' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Agreement For</label>
                      <select value={agreementSubType} onChange={(e) => setAgreementSubType(e.target.value)} className="input-field">
                        <option value="client">Client (Project 30/40/30)</option>
                        <option value="employee">Employee (Probation &amp; Bond)</option>
                        <option value="intern">Intern (50/50 Payment)</option>
                        <option value="course">Course Student (Fee Policy)</option>
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Ref. No (Optional)</label>
                    <input value={refNumber} onChange={(e) => setRefNumber(e.target.value)} className="input-field" placeholder="CI/2026/001" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Name *</label>
                    <input required value={personName} onChange={(e) => setPersonName(e.target.value)} className="input-field" placeholder="Full name" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Number</label>
                    <input value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} className="input-field" placeholder="+91 98765 43210" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                    <input type="date" value={docDate} onChange={(e) => setDocDate(e.target.value)} className="input-field" />
                  </div>
                </div>

                {docCategory === 'agreement' && agreementSubType === 'client' && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Project Name</label>
                      <input value={clientProjectName} onChange={(e) => setClientProjectName(e.target.value)} className="input-field" placeholder="E-commerce Website" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Total Project Value (₹)</label>
                      <input value={clientTotalValue} onChange={(e) => setClientTotalValue(e.target.value)} className="input-field" placeholder="50000" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
                      <input type="date" value={clientStartDate} onChange={(e) => setClientStartDate(e.target.value)} className="input-field" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Completion Date</label>
                      <input type="date" value={clientEndDate} onChange={(e) => setClientEndDate(e.target.value)} className="input-field" />
                    </div>
                  </div>
                )}

                {docCategory === 'agreement' && agreementSubType === 'employee' && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Designation</label>
                      <input value={empDesignation} onChange={(e) => setEmpDesignation(e.target.value)} className="input-field" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Joining Date</label>
                      <input type="date" value={empJoiningDate} onChange={(e) => setEmpJoiningDate(e.target.value)} className="input-field" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Probation (Months)</label>
                      <input type="number" value={empProbationMonths} onChange={(e) => setEmpProbationMonths(e.target.value)} className="input-field" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Bond (Years)</label>
                      <input type="number" step="0.5" value={empBondYears} onChange={(e) => setEmpBondYears(e.target.value)} className="input-field" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Salary / CTC (₹)</label>
                      <input value={empSalary} onChange={(e) => setEmpSalary(e.target.value)} className="input-field" />
                    </div>
                  </div>
                )}

                {docCategory === 'agreement' && agreementSubType === 'intern' && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Internship Name</label>
                      <input value={internName} onChange={(e) => setInternName(e.target.value)} className="input-field" placeholder="Web Development" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Duration</label>
                      <input value={internDuration} onChange={(e) => setInternDuration(e.target.value)} className="input-field" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Total Fee (₹)</label>
                      <input value={internTotalAmount} onChange={(e) => setInternTotalAmount(e.target.value)} className="input-field" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Stipend (₹) optional</label>
                      <input value={internStipend} onChange={(e) => setInternStipend(e.target.value)} className="input-field" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Period</label>
                      <input value={internStartEnd} onChange={(e) => setInternStartEnd(e.target.value)} className="input-field" placeholder="01 Jan 2026 - 31 Mar 2026" />
                    </div>
                  </div>
                )}

                {docCategory === 'agreement' && agreementSubType === 'course' && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Course Name</label>
                      <input value={courseName} onChange={(e) => setCourseName(e.target.value)} className="input-field" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Duration</label>
                      <input value={courseDuration} onChange={(e) => setCourseDuration(e.target.value)} className="input-field" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Total Fee (₹)</label>
                      <input value={courseFee} onChange={(e) => setCourseFee(e.target.value)} className="input-field" />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
                        <input type="date" value={courseStartDate} onChange={(e) => setCourseStartDate(e.target.value)} className="input-field" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
                        <input type="date" value={courseEndDate} onChange={(e) => setCourseEndDate(e.target.value)} className="input-field" />
                      </div>
                    </div>
                  </div>
                )}

                {docCategory === 'offer' && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Position</label>
                      <input value={offerPosition} onChange={(e) => setOfferPosition(e.target.value)} className="input-field" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Joining Date</label>
                      <input type="date" value={offerJoiningDate} onChange={(e) => setOfferJoiningDate(e.target.value)} className="input-field" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Salary / CTC (₹)</label>
                      <input value={offerSalary} onChange={(e) => setOfferSalary(e.target.value)} className="input-field" />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Other Terms (optional)</label>
                      <textarea rows={2} value={offerTerms} onChange={(e) => setOfferTerms(e.target.value)} className="input-field" />
                    </div>
                  </div>
                )}

                {docCategory === 'experience' && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Designation</label>
                      <input value={expDesignation} onChange={(e) => setExpDesignation(e.target.value)} className="input-field" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">From Date</label>
                      <input type="date" value={expFromDate} onChange={(e) => setExpFromDate(e.target.value)} className="input-field" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">To Date</label>
                      <input type="date" value={expToDate} onChange={(e) => setExpToDate(e.target.value)} className="input-field" />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Summary of Work (optional)</label>
                      <textarea rows={2} value={expSummary} onChange={(e) => setExpSummary(e.target.value)} className="input-field" />
                    </div>
                  </div>
                )}

                {docCategory === 'certificate' && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Course / Topic</label>
                      <input value={certTopic} onChange={(e) => setCertTopic(e.target.value)} className="input-field" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Duration</label>
                      <input value={certDuration} onChange={(e) => setCertDuration(e.target.value)} className="input-field" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Completion Date</label>
                      <input type="date" value={certDate} onChange={(e) => setCertDate(e.target.value)} className="input-field" />
                    </div>
                  </div>
                )}

                <button type="submit" className="btn-primary text-sm">
                  Generate on Official A4 Letterhead →
                </button>
              </div>
            </form>

            {/* Right: ERP Auto-Fill */}
            <div className="erp-card p-6 space-y-4 h-fit">
              <h3 className="text-sm font-bold text-[#196B7A] uppercase tracking-wider">Smart ERP Auto-Fill</h3>
              <p className="text-xs text-slate-500">Pick an existing Employee, Student, or Project to pre-fill details automatically.</p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Employee / Intern</label>
                <select onChange={(e) => handleAutofillEmployee(e.target.value)} defaultValue="" className="input-field text-xs">
                  <option value="" disabled>Select Staff / Intern...</option>
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.fullName} ({e.role})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Course Student</label>
                <select onChange={(e) => handleAutofillStudent(e.target.value)} defaultValue="" className="input-field text-xs">
                  <option value="" disabled>Select Student...</option>
                  {students.map((s) => <option key={s.id} value={s.id}>{s.fullName} — {s.courseName}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Client Project</label>
                <select onChange={(e) => handleAutofillProject(e.target.value)} defaultValue="" className="input-field text-xs">
                  <option value="" disabled>Select Project...</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.clientName || 'Client'})</option>)}
                </select>
              </div>
            </div>
          </div>
        )}

        {/* MODE 3: SAVED ARCHIVE */}
        {mode === 'archive' && (
          <div className="erp-card p-6">
            {savedDocs.length === 0 ? (
              <p className="text-center text-slate-500 py-10">No saved letterhead documents yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {savedDocs.map((d) => (
                  <div key={d.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-3">
                    <div>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-teal-50 text-[#196B7A] border border-teal-200">
                        {d.docCategory}
                      </span>
                      <h3 className="font-bold text-slate-900 mt-2">{d.title}</h3>
                      <p className="text-xs text-slate-500 mt-1">{d.personName || '—'} · {formatDocDate(d.docDate ? String(d.docDate).slice(0, 10) : '')}</p>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => loadArchivedDoc(d)} className="btn-primary flex-1 text-xs py-1.5">Open &amp; Print</button>
                      <button onClick={() => deleteArchivedDoc(d.id)} className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold">Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
}
