import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export function formatINR(amount) {
  const num = Number(amount || 0);
  return '₹' + num.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

export function formatDateReadable(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function drawCodeatHeader(doc, title, subtitle) {
  doc.setFillColor(12, 32, 56);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setFillColor(6, 182, 212);
  doc.rect(0, 34, 210, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('CODEAT INFOTECH', 14, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(186, 230, 253);
  doc.text('T-22 Anupam Amenity Center, Udhna Bus Depot, Surat - 394210', 14, 21);
  doc.text('codeatinfotech.com  |  +91 89808 71371  |  codeatinfotech@gmail.com', 14, 27);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(title, 196, 15, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(165, 243, 252);
  doc.text(subtitle || '', 196, 22, { align: 'right' });
}

export function downloadStudentFeeSlipPDF({ student, payment }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  drawCodeatHeader(doc, 'FEE RECEIPT', `Receipt #: ${payment.receiptNumber || 'N/A'}`);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('STUDENT & COURSE DETAILS', 14, 46);

  autoTable(doc, {
    startY: 50,
    theme: 'grid',
    styles: { fontSize: 9.5, cellPadding: 3 },
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42] },
    body: [
      ['Student Name', student.fullName || '—', 'Student ID', student.studentCode || `#${student.id}`],
      ['Course', student.courseName || '—', 'Batch', student.batchName || 'Regular'],
      ['Mobile', student.mobileNumber || '—', 'Email', student.email || '—'],
      ['Payment Date', formatDateReadable(payment.paymentDate), 'Payment Mode', payment.paymentMode || 'Cash'],
      ['Transaction Ref', payment.transactionId || 'N/A', 'Status', student.pendingAmount <= 0 ? 'FULLY PAID' : 'PARTIAL'],
    ],
  });

  const y1 = doc.lastAutoTable.finalY + 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('PAYMENT BREAKDOWN', 14, y1);

  autoTable(doc, {
    startY: y1 + 4,
    theme: 'striped',
    head: [['Description', 'Amount (INR)']],
    headStyles: { fillColor: [12, 32, 56], textColor: [255, 255, 255] },
    body: [
      ['Total Agreed Course Fees', formatINR(student.totalFees)],
      ['Amount Paid in This Receipt', formatINR(payment.amount)],
      ['Total Paid Till Date', formatINR(student.paidAmount)],
      ['Remaining Pending Balance', formatINR(student.pendingAmount)],
    ],
    styles: { fontSize: 10, cellPadding: 3.5 },
  });

  const y2 = doc.lastAutoTable.finalY + 12;
  if (payment.notes) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`Notes: ${payment.notes}`, 14, y2);
  }

  doc.setDrawColor(148, 163, 184);
  doc.line(14, 252, 72, 252);
  doc.line(138, 252, 196, 252);
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Student / Parent Signature', 14, 258);
  doc.text('For Codeat Infotech (Authorized)', 196, 258, { align: 'right' });

  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text('This is a computer-generated official receipt issued by Codeat Infotech ERP.', 105, 282, { align: 'center' });

  doc.save(`Fee_Slip_${payment.receiptNumber || student.id}.pdf`);
}

export function downloadProjectReceiptPDF({ project, payment }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  drawCodeatHeader(doc, 'PAYMENT RECEIPT', `Receipt #: ${payment.receiptNumber || 'N/A'}`);

  doc.setTextColor(15, 23, 42);
  autoTable(doc, {
    startY: 46,
    theme: 'grid',
    styles: { fontSize: 9.5, cellPadding: 3 },
    body: [
      ['Project Name', project.name || '—', 'Project Code', project.projectCode || '—'],
      ['Client Name', project.clientName || '—', 'Project Type', project.projectType || 'Software'],
      ['Milestone', payment.milestone || 'Project Payment', 'Payment Mode', payment.paymentMode || 'Bank'],
      ['Payment Date', formatDateReadable(payment.paymentDate), 'Transaction Ref', payment.transactionId || 'N/A'],
    ],
  });

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 10,
    theme: 'striped',
    head: [['Summary', 'Amount (INR)']],
    headStyles: { fillColor: [12, 32, 56], textColor: [255, 255, 255] },
    body: [
      ['Total Project Contract Value', formatINR(project.budget)],
      ['Amount Received (This Receipt)', formatINR(payment.amount)],
      ['Total Received Till Date', formatINR(project.receivedAmount)],
      ['Balance Receivable', formatINR(project.pendingAmount)],
    ],
    styles: { fontSize: 10, cellPadding: 3.5 },
  });

  doc.setDrawColor(148, 163, 184);
  doc.line(138, 252, 196, 252);
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('For Codeat Infotech (Authorized Signatory)', 196, 258, { align: 'right' });
  doc.save(`Project_Receipt_${payment.receiptNumber || project.id}.pdf`);
}

export function downloadPayslipPDF(record) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  drawCodeatHeader(doc, 'SALARY SLIP', `Period: ${record.monthYear}`);

  autoTable(doc, {
    startY: 46,
    theme: 'grid',
    styles: { fontSize: 9.5, cellPadding: 3 },
    body: [
      ['Employee Name', record.employeeName, 'Employee Code', record.empCode],
      ['Designation', record.designation || '—', 'Department', record.department || '—'],
      ['Working Days', String(record.workingDays), 'Present / Leave', `${record.presentDays} Present / ${record.leaveDays} Leave`],
      ['Payment Status', String(record.paymentStatus).toUpperCase(), 'Payment Date', formatDateReadable(record.paymentDate)],
    ],
  });

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 10,
    theme: 'striped',
    head: [['Earnings / Deductions', 'Amount (INR)']],
    headStyles: { fillColor: [12, 32, 56], textColor: [255, 255, 255] },
    body: [
      ['Basic Salary', formatINR(record.basicSalary)],
      ['Allowances', formatINR(record.allowances)],
      ['Bonus / Incentives', formatINR(record.bonus)],
      ['Deductions', `- ${formatINR(record.deductions)}`],
      ['NET PAYABLE SALARY', formatINR(record.netSalary)],
    ],
    styles: { fontSize: 10, cellPadding: 3.5 },
  });

  doc.setDrawColor(148, 163, 184);
  doc.line(138, 252, 196, 252);
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('HR / Authorized Signatory', 196, 258, { align: 'right' });
  doc.save(`Payslip_${record.empCode}_${record.monthYear}.pdf`);
}
