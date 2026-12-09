import { fmtDate, fmtMoney } from '@/lib/formatters';
import type { ReceiptData } from '@/types/receipt';

const METHOD: Record<string, string> = { CASH: 'Cash', UPI: 'UPI', CARD: 'Card', BANK_TRANSFER: 'Bank transfer' };
export const methodName = (m: string) => METHOD[m] ?? m;

/** Receipt as a WhatsApp message (plain text, reads well on a phone). */
export function receiptMessage(r: ReceiptData) {
  const first = r.member.name.split(' ')[0];
  const lines = [
    `🧾 *${r.gym.name} — Payment receipt*`,
    ``,
    `Hi ${first}, thank you! We received *${fmtMoney(r.amount)}*.`,
    ``,
    `Receipt no: ${r.number}`,
    `Date: ${fmtDate(r.paidAt)}`,
    `Member: ${r.member.name} (${r.member.code})`,
    `Paid by: ${methodName(r.method)}${r.reference ? ` (${r.reference})` : ''}`,
    r.plan ? `Plan: ${r.plan.name}, ${fmtDate(r.plan.startDate)} – ${fmtDate(r.plan.endDate)}` : '',
    r.plan ? (r.plan.balance > 0 ? `Still due: *${fmtMoney(r.plan.balance)}*` : `Fully paid ✅`) : '',
    r.plan && r.plan.balance > 0 && r.gym.upiId ? `Pay the rest by UPI: ${r.gym.upiId}` : '',
    ``,
    r.gym.paymentNote || '',
    `— ${r.gym.name}${r.gym.phone ? `, ${r.gym.phone}` : ''}`,
  ];
  return lines.filter((l, i, a) => l !== '' || (a[i - 1] !== '' && i > 0)).join('\n').trim();
}

/** Opens the printable receipt page in a new tab. */
export const openReceipt = (paymentId: string) => window.open(`/receipt/${paymentId}`, '_blank', 'noopener');
