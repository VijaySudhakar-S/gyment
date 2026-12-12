'use client';

import { Mail, Phone } from 'lucide-react';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { waTo } from '@/lib/share/workoutMessages';
import type { SupportContact } from '@/types/support';

/** WhatsApp / Call / Email buttons for the Gyment team. Free links only (wa.me, tel:, mailto:). */
export function ContactUs({ contact, message, compact = false }: { contact: SupportContact; message: string; compact?: boolean }) {
  const btn = `flex-1 min-w-0 inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors ${compact ? 'h-9 px-3 text-[12.5px]' : 'h-11 px-4 text-[14px]'}`;
  if (!contact.phone && !contact.email) {
    return <p className="m-0 text-[13px] text-gyment-muted">Please contact the {contact.name} team to continue.</p>;
  }
  return (
    <div className="flex flex-wrap gap-2">
      {contact.phone && (
        <a href={waTo(contact.phone, message)} target="_blank" rel="noreferrer" className={`${btn} bg-[#25D366] hover:bg-[#1ebe5b] !text-white`}>
          <WhatsAppIcon className="w-4 h-4" color="#ffffff" /> WhatsApp
        </a>
      )}
      {contact.phone && (
        <a href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`} className={`${btn} bg-primary/10 hover:bg-primary/15 !text-primary-dark dark:!text-primary`}>
          <Phone className="w-4 h-4" /> Call
        </a>
      )}
      {contact.email && (
        <a href={`mailto:${contact.email}?subject=${encodeURIComponent('Continue my Gyment subscription')}&body=${encodeURIComponent(message)}`} className={`${btn} bg-gyment-text/[0.05] hover:bg-gyment-text/[0.09] !text-gyment-text`}>
          <Mail className="w-4 h-4" /> Email
        </a>
      )}
    </div>
  );
}
