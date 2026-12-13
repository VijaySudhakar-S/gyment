'use client';

import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { waTo } from '@/lib/share/workoutMessages';
import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { App, Dropdown, Tooltip } from 'antd';
import { motion } from 'framer-motion';
import { ArrowLeft, KeyRound, Ban, CalendarDays, Mail, MapPin, MoreHorizontal, Pencil, Phone, Power, Trash2, UserRound } from 'lucide-react';
import { Topbar } from '@/components/super-admin/header/Topbar';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { GymDetailSkeleton } from '@/components/shared/skeletons';
import { dashItem, dashStagger } from '@/components/shared/DashboardKit';
import { initials } from '@/lib/formatters';
import { gymsApi, GymData } from '@/lib/api/superadmin/gyms.api';
import { EditGymModal } from '@/components/super-admin/gyms/EditGymModal';
import { RenewGymSubscriptionModal } from '@/components/super-admin/gyms/RenewGymSubscriptionModal';
import { GymBillingPanel } from '@/components/super-admin/billing/GymBillingPanel';
import { GymPartnerCard } from '@/components/super-admin/dealers/GymPartnerCard';
import { DeleteGymModal, ToggleGymModal } from '@/components/super-admin/gyms/GymActionModals';
import { OwnerPasswordModal } from '@/components/super-admin/gyms/OwnerPasswordModal';
import { fmtDate } from '@/components/super-admin/billing/BillingKit';
import { Row, CopyChip, SubscriptionCard } from '@/components/super-admin/gyms/GymDetailParts';

const glassBtn =
  'g-glass h-10 px-4 rounded-full border text-[13.5px] font-semibold text-gyment-text inline-flex items-center justify-center gap-2 cursor-pointer transition-colors hover:border-primary/40';


export default function GymDetailPage({ params }: { params: Promise<{ gymId: string }> }) {
  const { message } = App.useApp();
  const { gymId } = use(params);
  const router = useRouter();

  const [gym, setGym] = useState<GymData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [billingKey, setBillingKey] = useState(0);

  const [editOpen, setEditOpen] = useState(false);
  const [renewOpen, setRenewOpen] = useState(false);
  const [renewMode, setRenewMode] = useState<'RENEW' | 'UPGRADE'>('RENEW');
  const [toggling, setToggling] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);

  const fetchGym = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await gymsApi.getById(gymId);
      if (res.status && res.data) setGym(res.data);
    } catch (error: any) {
      message.error(error.message || 'Failed to load gym');
    } finally {
      setIsLoading(false);
    }
  }, [gymId, message]);

  useEffect(() => {
    fetchGym();
  }, [fetchGym]);

  // Jump to #billing when linked from elsewhere
  useEffect(() => {
    if (gym && typeof window !== 'undefined' && window.location.hash === '#billing') {
      document.getElementById('billing')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [gym]);

  const refreshAll = async () => {
    await fetchGym();
    setBillingKey((k) => k + 1);
  };

  const openRenew = (mode: 'RENEW' | 'UPGRADE') => {
    setRenewMode(mode);
    setRenewOpen(true);
  };

  // Skeleton only on first load — refreshes keep the page in place
  if (isLoading && !gym) {
    return (
      <>
        <Topbar title="Gym" subtitle="Loading…" />
        <main className="w-full max-w-[1600px] px-4 sm:px-6 lg:px-8 pt-1 pb-8">
          <GymDetailSkeleton />
        </main>
      </>
    );
  }

  if (!gym) {
    return (
      <>
        <Topbar title="Gym not found" subtitle="It may have been deleted." />
        <main className="w-full max-w-[1600px] px-4 sm:px-6 lg:px-8 pt-1 pb-8">
          <div className="g-card p-10 text-center">
            <p className="m-0 text-[14px] text-gyment-text">We couldn’t find this gym.</p>
            <Link href="/super-admin/gyms" className="inline-flex mt-4 h-9 px-4 rounded-full bg-primary text-white text-[13px] font-semibold items-center gap-1.5">
              <ArrowLeft className="w-4 h-4" /> Back to gyms
            </Link>
          </div>
        </main>
      </>
    );
  }

  const owner = gym.ownerName || gym.primaryAdmin?.name || '—';
  const phone = gym.contactPhone || gym.ownerPhone || gym.primaryAdmin?.phone || null;
  const email = gym.contactEmail || gym.primaryAdmin?.email || null;
  const place = [gym.location, gym.city].filter(Boolean).join(', ');
  const address = [gym.address, gym.location, gym.city, gym.state, gym.pincode].filter(Boolean).join(', ');
  const suspended = gym.status === 'SUSPENDED' || gym.status === 'INACTIVE';

  return (
    <>
      <Topbar title="Gym" subtitle="Profile, subscription and billing." />

      <motion.main variants={dashStagger} initial="hidden" animate="show" className="w-full max-w-[1600px] px-4 sm:px-6 lg:px-8 pt-1 pb-8 space-y-4">
        <motion.div variants={dashItem}>
          <Link href="/super-admin/gyms" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-gyment-muted hover:text-gyment-text transition-colors">
            <ArrowLeft className="w-4 h-4" /> All gyms
          </Link>
        </motion.div>

        {/* Header: who this gym is + every action, once */}
        <motion.section variants={dashItem} className="g-card p-5 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center gap-5">
            <div className="flex items-center gap-4 min-w-0 flex-1">
              <div className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 rounded-[18px] bg-[linear-gradient(135deg,rgba(53,196,119,0.2),rgba(31,137,84,0.28))] text-primary-dark dark:text-primary flex items-center justify-center text-[20px] font-bold">
                {initials(gym.name)}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="m-0 text-[22px] sm:text-[26px] font-semibold tracking-tight text-gyment-text truncate">{gym.name}</h1>
                  <StatusBadge status={gym.status} />
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-gyment-muted">
                  <Tooltip title="Gym code — a short ID for support calls, search and invoices. It never changes.">
                    <span className="font-mono cursor-help">{gym.code}</span>
                  </Tooltip>
                  {place && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" /> {place}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <UserRound className="w-3.5 h-3.5" /> {owner}
                  </span>
                  {phone && (
                    <a href={`tel:${phone}`} className="inline-flex items-center gap-1.5 hover:text-primary-dark">
                      <Phone className="w-3.5 h-3.5" /> {phone}
                    </a>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap lg:justify-end">
              <button type="button" onClick={() => setEditOpen(true)} className={glassBtn}>
                <Pencil className="w-4 h-4" /> Edit
              </button>
              <Dropdown
                trigger={['click']}
                placement="bottomRight"
                menu={{
                  items: [
                    { key: 'password', icon: <KeyRound className="w-4 h-4" />, label: 'Reset owner password', onClick: () => setPwOpen(true) },
                    ...(email
                      ? [
                          { key: 'mail', icon: <Mail className="w-4 h-4" />, label: 'Email owner', onClick: () => (window.location.href = `mailto:${email}`) },
                          { type: 'divider' as const },
                        ]
                      : []),
                    suspended
                      ? { key: 'activate', icon: <Power className="w-4 h-4" />, label: 'Activate gym', onClick: () => setToggling(true) }
                      : { key: 'suspend', danger: true, icon: <Ban className="w-4 h-4" />, label: 'Suspend gym', onClick: () => setToggling(true) },
                    { key: 'delete', danger: true, icon: <Trash2 className="w-4 h-4" />, label: 'Delete gym', onClick: () => setDeleting(true) },
                  ],
                }}
              >
                <button type="button" aria-label="More actions" className="g-glass w-10 h-10 rounded-full border flex items-center justify-center text-gyment-muted hover:text-gyment-text hover:border-primary/40 cursor-pointer transition-colors">
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </Dropdown>
            </div>
          </div>
        </motion.section>

        <motion.div variants={dashItem}><GymPartnerCard gymId={gym.id} /></motion.div>

        {/* Body: billing is the work; subscription + details sit beside it */}
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-4 items-start">
          <motion.div variants={dashItem} id="billing" className="scroll-mt-24 min-w-0 order-2 xl:order-1">
            <GymBillingPanel
              gymId={gym.id}
              gymName={gym.name}
              refreshKey={billingKey}
              hideRenew
              onRenew={() => openRenew('RENEW')}
              onChanged={fetchGym}
            />
          </motion.div>

          <motion.aside variants={dashItem} className="space-y-4 order-1 xl:order-2">
            <SubscriptionCard gym={gym} onRenew={() => openRenew('RENEW')} onUpgrade={() => openRenew('UPGRADE')} />

            <div className="g-card px-5 py-3">
              <div className="flex items-center justify-between pt-1.5 pb-1">
                <div className="text-[12px] font-semibold uppercase tracking-[0.06em] text-gyment-muted">Details</div>
                <button type="button" onClick={() => setEditOpen(true)} className="text-[12.5px] font-semibold text-primary-dark dark:text-primary cursor-pointer">
                  Edit
                </button>
              </div>
              <div className="divide-y divide-primary/10">
                <Row icon={UserRound} label="Owner">
                  {owner}
                  {gym.primaryAdmin?.email && gym.primaryAdmin.email !== email && (
                    <span className="block text-[12px] text-gyment-muted">Login: {gym.primaryAdmin.email}</span>
                  )}
                  <button type="button" onClick={() => setPwOpen(true)} className="ml-2 translate-y-0.5 inline-flex items-center gap-1 text-[12px] font-semibold text-primary-dark dark:text-primary cursor-pointer">
                    <KeyRound className="w-3 h-3" /> Reset password
                  </button>
                </Row>
                {email && (
                  <Row icon={Mail} label="Email">
                    <a href={`mailto:${email}`} className="hover:text-primary-dark break-all">{email}</a>
                  </Row>
                )}
                {phone && (
                  <Row icon={Phone} label="Mobile">
                    <a href={`tel:${phone}`} className="hover:text-primary-dark">{phone}</a>
                    <a
                      href={waTo(phone, `Hi ${owner.split(' ')[0]}, this is the Gyment team. `)}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-2 translate-y-0.5 inline-flex items-center gap-1 text-[12px] font-semibold !text-[#1a9e52]"
                    >
                      <WhatsAppIcon className="w-3.5 h-3.5" /> WhatsApp
                    </a>
                  </Row>
                )}
                <Row icon={MapPin} label="Address">{address || <span className="text-gyment-muted">Not added</span>}</Row>
                <Row icon={CalendarDays} label="Joined">
                  {fmtDate(gym.createdAt)}
                  <span className="block text-[12px] text-gyment-muted">{gym.selfSignup ? 'Signed up on the website (self signup)' : 'Added by super admin'}</span>
                </Row>
                <Row label="Database">
                  <CopyChip value={gym.schemaName} label="schema name" />
                </Row>
              </div>
            </div>
          </motion.aside>
        </div>
      </motion.main>

      <EditGymModal open={editOpen} onClose={() => setEditOpen(false)} gym={gym} onSuccess={refreshAll} />

      <RenewGymSubscriptionModal
        open={renewOpen}
        onClose={() => setRenewOpen(false)}
        gymId={gym.id}
        gymName={gym.name}
        currentSub={gym.activeSubscription}
        initialMode={renewMode}
        onSuccess={refreshAll}
      />

      <ToggleGymModal gym={toggling ? gym : null} onClose={() => setToggling(false)} onDone={refreshAll} onNeedsRenew={() => openRenew('RENEW')} />
      <OwnerPasswordModal gymId={gym.id} gymName={gym.name} open={pwOpen} onClose={() => setPwOpen(false)} />
      <DeleteGymModal gym={deleting ? gym : null} onClose={() => setDeleting(false)} onDeleted={() => router.push('/super-admin/gyms')} />
    </>
  );
}
