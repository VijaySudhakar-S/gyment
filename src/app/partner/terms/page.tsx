import type { Metadata } from 'next';
import Link from 'next/link';
import { GymentLogo } from '@/components/auth/AuthShell';
import { PARTNER_TERMS_VERSION } from '@/lib/dealer/rules';

export const metadata: Metadata = { title: 'Partner terms — Gyment' };

const S = ({ n, t, children }: { n: number; t: string; children: React.ReactNode }) => (
  <section className="mt-8">
    <h2 className="m-0 text-[18px] font-bold tracking-[-0.01em]">{n}. {t}</h2>
    <div className="mt-2 space-y-2 text-[15px] leading-relaxed text-gyment-text/85">{children}</div>
  </section>
);

/** The rules a partner accepts when applying. Amounts follow Super admin → Partners → Program rules. */
export default function PartnerTermsPage() {
  return (
    <div className="min-h-dvh bg-[#f6fbf8] dark:bg-[#0b120e] text-gyment-text">
      <div className="mx-auto max-w-3xl px-5 py-8 sm:py-12">
        <div className="flex items-center justify-between">
          <Link href="/partner" aria-label="Gyment partners"><GymentLogo size="sm" /></Link>
          <Link href="/partner#apply" className="h-10 px-4 rounded-full bg-primary !text-white text-[13.5px] font-semibold inline-flex items-center">Apply</Link>
        </div>
        <h1 className="m-0 mt-10 text-[34px] sm:text-[42px] font-extrabold tracking-[-0.035em]">Gyment partner terms</h1>
        <p className="m-0 mt-2 text-[14px] text-gyment-muted">Version {PARTNER_TERMS_VERSION}. In simple words — what you can expect from us, and what we expect from you.</p>

        <S n={1} t="What a partner does">
          <p className="m-0">You introduce gym owners to Gyment and help them start using it. You are an independent partner — not an employee, agent or franchise of Gyment — and you work at your own time and cost.</p>
        </S>
        <S n={2} t="Which gyms count as yours">
          <p className="m-0">A gym is linked to you when it signs up with your partner link or code. One gym has one partner, for good. You cannot use your own gym, or a gym owned by your family, to earn commission.</p>
        </S>
        <S n={3} t="What you earn">
          <p className="m-0">You earn a percentage of the money a linked gym actually pays Gyment for its plan. The percentage depends on your level (Starter, Silver or Gold), which goes up with the number of your gyms that are paying. The current percentages, bonus and limits are shown on the partner page and in your partner app, and apply from the day of each payment.</p>
          <p className="m-0">Free trials, discounts we give, and amounts we waive earn nothing.</p>
        </S>
        <S n={4} t="When you get paid">
          <p className="m-0">Each commission waits for a short period after the gym pays, in case the payment is refunded. After that it is ready, and we pay ready amounts to your UPI ID about once a month, once they reach the minimum payout. Smaller amounts carry over. Please keep your UPI ID and PAN correct in the app.</p>
        </S>
        <S n={5} t="Refunds and taking money back">
          <p className="m-0">If a gym’s payment is refunded or cancelled, the commission on it is cancelled. If it was already paid to you, the same amount is taken from your next payout.</p>
        </S>
        <S n={6} t="Tax (TDS)">
          <p className="m-0">Where Indian tax law requires it, we deduct TDS from your commission and deposit it against your PAN. Each payout statement shows the TDS deducted. You are responsible for your own income tax.</p>
        </S>
        <S n={7} t="How to talk about Gyment">
          <p className="m-0">Be honest with gym owners. Do not promise discounts, free months, features or prices that Gyment does not offer, and do not collect any money from gyms for Gyment — gyms always pay Gyment directly. Do not spam, and do not use the Gyment name or logo in a way that makes you look like Gyment staff.</p>
        </S>
        <S n={8} t="The demo">
          <p className="m-0">The demo gym is for showing Gyment to gym owners. It contains sample data only and cannot be changed.</p>
        </S>
        <S n={9} t="Pausing or ending the partnership">
          <p className="m-0">You can stop at any time. We may pause or end a partnership if these terms are broken, for example misleading gym owners or self-referral. While paused, new payments from your gyms earn nothing. Commission that was already ready before the pause is still paid, unless it came from a broken rule.</p>
        </S>
        <S n={10} t="Changes">
          <p className="m-0">We may change the percentages, bonus or these terms. Changes apply to payments made after we update them, and we will show the new version here.</p>
        </S>
        <p className="m-0 mt-10 text-[13px] text-gyment-muted">Questions? Contact the Gyment team from the partner app.</p>
      </div>
    </div>
  );
}
