/** Free sharing: WhatsApp click-to-chat links and a printable receipt (no paid APIs). */
import { fmtDate, fmtMoney } from '@/lib/formatters';
import type { MemberPaymentItem, MemberProfile } from '@/types/memberships';

const METHOD: Record<string, string> = { CASH: 'Cash', UPI: 'UPI', CARD: 'Card', BANK_TRANSFER: 'Bank transfer' };

/** wa.me link; Indian 10-digit numbers get the 91 country code. */
/** Indian mobile in wa.me form: 91 + 10 digits (handles +91, 091, 0 and spaces). */
export function waNumber(phone: string) {
  let d = phone.replace(/\D/g, '');
  if (d.length === 13 && d.startsWith('091')) d = d.slice(1);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 10) d = `91${d}`;
  return d;
}

export function waLink(phone: string, text?: string) {
  const digits = waNumber(phone);
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

export function receiptText(m: MemberProfile, p: MemberPaymentItem) {
  return [
    `${m.gymName} — payment receipt`,
    `Receipt: ${p.invoiceNumber}`,
    `Member: ${m.name} (${m.memberCode})`,
    `Amount: ${fmtMoney(p.amount)} by ${METHOD[p.method] ?? p.method}`,
    p.planName ? `For: ${p.planName}` : '',
    `Date: ${fmtDate(p.paidAt)}`,
    m.dues > 0 ? `Still due: ${fmtMoney(m.dues)}` : 'Thank you!',
  ]
    .filter(Boolean)
    .join('\n');
}

export function reminderText(m: MemberProfile, upi?: string) {
  const first = m.name.split(' ')[0];
  if (m.dues > 0) return `Hi ${first}, this is ${m.gymName}. ${fmtMoney(m.dues)} is pending on your membership. You can pay at the front desk or by UPI${upi ? ` to ${upi}` : ''}. Thank you!`;
  if (m.state === 'expired') return `Hi ${first}, your ${m.gymName} membership has ended. Renew at the front desk to keep training — we'd love to see you back!`;
  if (m.current) return `Hi ${first}, your ${m.current.plan.name} membership at ${m.gymName} ends on ${fmtDate(m.current.endDate)}. Renew at the front desk to continue without a break.`;
  return `Hi ${first}, this is ${m.gymName}.`;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Opens a print-ready receipt in a new window. */
export function printReceipt(m: MemberProfile, p: MemberPaymentItem) {
  const w = window.open('', '_blank', 'width=480,height=640');
  if (!w) return false;
  const row = (k: string, v: string) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`;
  w.document.write(`<!doctype html><html><head><title>${esc(p.invoiceNumber)}</title><style>
    body{font-family:system-ui,sans-serif;color:#17201b;margin:32px}
    h1{font-size:20px;margin:0}.muted{color:#6b756f;font-size:13px}
    .amt{font-size:34px;font-weight:700;margin:24px 0 4px;color:#1f8954}
    table{width:100%;border-collapse:collapse;margin-top:16px;font-size:14px}
    td{padding:8px 0;border-bottom:1px solid #e6ebe8}td:last-child{text-align:right;font-weight:600}
    @media print{button{display:none}}
  </style></head><body>
    <h1>${esc(m.gymName)}</h1><div class="muted">Payment receipt</div>
    <div class="amt">${esc(fmtMoney(p.amount))}</div><div class="muted">received ${esc(fmtDate(p.paidAt))}</div>
    <table>
      ${row('Receipt no.', p.invoiceNumber)}
      ${row('Member', `${m.name} (${m.memberCode})`)}
      ${row('Mobile', m.phone)}
      ${p.planName ? row('For', p.planName) : ''}
      ${row('Paid by', METHOD[p.method] ?? p.method)}
      ${p.reference ? row('Reference', p.reference) : ''}
      ${row('Balance due', m.dues > 0 ? fmtMoney(m.dues) : 'Nil')}
    </table>
    <p class="muted" style="margin-top:28px">Thank you for training with us.</p>
    <button onclick="window.print()" style="margin-top:12px;padding:10px 18px;border:0;border-radius:10px;background:#1f8954;color:#fff;font-weight:600;cursor:pointer">Print</button>
  </body></html>`);
  w.document.close();
  return true;
}

/* ── Payments page rows (no full profile needed) ── */

export interface ReceiptInput {
  gymName: string;
  invoiceNumber: string;
  memberName: string;
  memberCode: string;
  phone: string;
  plan: string | null;
  amount: number;
  method: string;
  reference: string | null;
  paidAt: string;
}

export function rowReceiptText(r: ReceiptInput) {
  return [
    `${r.gymName} — payment receipt`,
    `Receipt: ${r.invoiceNumber}`,
    `Member: ${r.memberName} (${r.memberCode})`,
    `Amount: ${fmtMoney(r.amount)} by ${METHOD[r.method] ?? r.method}`,
    r.plan ? `For: ${r.plan}` : '',
    `Date: ${fmtDate(r.paidAt)}`,
    'Thank you!',
  ]
    .filter(Boolean)
    .join('\n');
}

export function printRowReceipt(r: ReceiptInput) {
  const w = window.open('', '_blank', 'width=480,height=640');
  if (!w) return false;
  const row = (k: string, v: string) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`;
  w.document.write(`<!doctype html><html><head><title>${esc(r.invoiceNumber)}</title><style>
    body{font-family:system-ui,sans-serif;color:#17201b;margin:32px}h1{font-size:20px;margin:0}.muted{color:#6b756f;font-size:13px}
    .amt{font-size:34px;font-weight:700;margin:24px 0 4px;color:#1f8954}table{width:100%;border-collapse:collapse;margin-top:16px;font-size:14px}
    td{padding:8px 0;border-bottom:1px solid #e6ebe8}td:last-child{text-align:right;font-weight:600}@media print{button{display:none}}
  </style></head><body><h1>${esc(r.gymName)}</h1><div class="muted">Payment receipt</div>
    <div class="amt">${esc(fmtMoney(r.amount))}</div><div class="muted">received ${esc(fmtDate(r.paidAt))}</div>
    <table>${row('Receipt no.', r.invoiceNumber)}${row('Member', `${r.memberName} (${r.memberCode})`)}${row('Mobile', r.phone)}${r.plan ? row('For', r.plan) : ''}${row('Paid by', METHOD[r.method] ?? r.method)}${r.reference ? row('Reference', r.reference) : ''}</table>
    <p class="muted" style="margin-top:28px">Thank you for training with us.</p>
    <button onclick="window.print()" style="margin-top:12px;padding:10px 18px;border:0;border-radius:10px;background:#1f8954;color:#fff;font-weight:600;cursor:pointer">Print</button>
  </body></html>`);
  w.document.close();
  return true;
}

/* ── Detailed reminders (Analytics "Needs your attention") ── */

const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
const daysUntil = (iso: string) => Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));

export interface ReminderPerson {
  name: string;
  plan: string;
  startDate: string | null;
  endDate: string | null;
  amount?: number;
  lastVisit?: string | null;
}

export function renewalReminder(gym: string, p: ReminderPerson) {
  const first = p.name.split(' ')[0];
  if (!p.endDate) return `Hi ${first}, this is ${gym}.`;
  const n = daysUntil(p.endDate);
  return [
    `Hi ${first}, this is ${gym}.`,
    ``,
    `Your ${p.plan} membership ends on ${longDate(p.endDate)} (${n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`}).`,
    `Renew before it ends to keep training without a break.`,
    ``,
    `You can renew at the front desk, or reply here and we will help you.`,
    `Thank you!`,
  ].join('\n');
}

export function duesReminder(gym: string, p: ReminderPerson, upi?: string) {
  const first = p.name.split(' ')[0];
  return [
    `Hi ${first}, this is ${gym}.`,
    ``,
    `A balance of ${fmtMoney(p.amount ?? 0)} is pending on your ${p.plan} membership${p.startDate && p.endDate ? ` (${longDate(p.startDate)} – ${longDate(p.endDate)})` : ''}.`,
    upi ? `You can pay at the front desk or by UPI to ${upi}.` : `You can pay at the front desk or by UPI.`,
    ``,
    `If you have already paid, please reply here so we can update it.`,
    `Thank you!`,
  ].join('\n');
}

export function missYouReminder(gym: string, p: ReminderPerson) {
  const first = p.name.split(' ')[0];
  return [
    `Hi ${first}, this is ${gym}.`,
    ``,
    p.lastVisit ? `We haven't seen you since ${longDate(p.lastVisit)}.` : `We haven't seen you at the gym yet.`,
    p.endDate ? `Your ${p.plan} membership is active till ${longDate(p.endDate)} — don't let the days go unused!` : `Your membership is still active.`,
    ``,
    `Come in this week and keep your progress going. 💪`,
    `See you soon!`,
  ].join('\n');
}

/** WhatsApp follow-up for someone who enquired but hasn't joined. */
export function enquiryFollowUp(gym: string, name: string, opts: { cheapest?: { name: string; price: number } | null; hours?: string | null; interest?: string | null }) {
  const first = name.split(' ')[0];
  return [
    `Hi ${first}, this is ${gym} 👋`,
    ``,
    `Thanks for checking us out${opts.interest ? ` — great choice going for ${opts.interest.toLowerCase()}` : ''}!`,
    opts.cheapest ? `Our ${opts.cheapest.name} plan is just ${fmtMoney(opts.cheapest.price)}.` : '',
    `Come in for a free trial session${opts.hours ? ` anytime ${opts.hours}` : ''}.`,
    ``,
    `Any questions? Just reply here.`,
  ]
    .filter((l, i, a) => l !== '' || (i > 0 && a[i - 1] !== ''))
    .join('\n');
}
