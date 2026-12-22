export function generateReceiptNumber(prefix = 'CI') {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `${prefix}-${y}${m}${d}-${rand}`;
}

export function normalizePaymentMode(mode) {
  const m = String(mode || 'Cash').trim().toLowerCase();
  if (m === 'upi') return 'UPI';
  if (m === 'bank' || m === 'bank_transfer' || m === 'neft' || m === 'rtgs' || m === 'imps') return 'Bank';
  if (m === 'online' || m === 'card' || m === 'razorpay') return 'Online';
  return 'Cash';
}

export function todayISO() {
  const now = new Date();
  const ist = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const y = ist.getFullYear();
  const m = String(ist.getMonth() + 1).padStart(2, '0');
  const d = String(ist.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
