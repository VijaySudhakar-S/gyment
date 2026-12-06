'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { App } from 'antd';
import { motion } from 'framer-motion';
import { GymAdminTopbar } from '@/components/gym-admin/layout/GymAdminTopbar';
import { dashItem, dashStagger } from '@/components/shared/DashboardKit';
import { PanelTabs } from '@/components/super-admin/analytics/AnalyticsKit';
import { CheckInSearch } from '@/components/gym-admin/checkin/CheckInSearch';
import { EntranceQrCard } from '@/components/gym-admin/checkin/EntranceQrCard';
import { DeskSummary, MissingList, TodayList } from '@/components/gym-admin/checkin/TodayBoard';
import { useGymAdmin } from '@/context/GymAdminContext';
import { attendanceApi } from '@/lib/api/gymadmin/attendance.api';
import { checkinApi } from '@/lib/api/gymadmin/checkin.api';
import { membersApi } from '@/lib/api/gymadmin/members.api';
import { fmtMoney } from '@/lib/formatters';
import type { CheckInBoard, CheckInCandidate, MissingMember, TodayCheckIn } from '@/types/checkin';

const POLL_MS = 8000;

/** Front-desk check-in: find & check in, today's live list, entrance QR, and who's gone missing. */
export default function CheckInPage() {
  const { message, modal } = App.useApp();
  const { hasFeature, gymName } = useGymAdmin();
  const qrEnabled = hasFeature('attendance_qr');

  const [board, setBoard] = useState<CheckInBoard | null>(null);
  const [tab, setTab] = useState<'today' | 'missing'>('today');
  const [missing, setMissing] = useState<MissingMember[] | null>(null);
  const [days, setDays] = useState(5);
  const [version, setVersion] = useState(0);

  const loadBoard = useCallback(async () => {
    try {
      const r = await checkinApi.today();
      if (r.data) setBoard(r.data);
    } catch {
      /* keep showing the last list; next poll retries */
    }
  }, []);

  // live list: poll while the tab is visible, refresh on focus
  useEffect(() => {
    let t: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      loadBoard();
      if (!t) t = setInterval(loadBoard, POLL_MS);
    };
    const stop = () => {
      if (t) clearInterval(t);
      t = null;
    };
    const onVis = () => (document.hidden ? stop() : start());
    start();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [loadBoard]);

  useEffect(() => {
    if (tab !== 'missing') return;
    let alive = true;
    checkinApi
      .missing(days)
      .then((r) => alive && setMissing(r.data ?? []))
      .catch(() => alive && setMissing([]));
    return () => {
      alive = false;
    };
  }, [tab, days, version]);

  const after = () => {
    setVersion((v) => v + 1);
    loadBoard();
  };

  const onCheckIn = async (m: CheckInCandidate) => {
    try {
      await membersApi.act(m.id, { action: 'checkin' });
      message.success(`${m.name.split(' ')[0]} is checked in`);
      if (m.dues > 0) message.warning(`${fmtMoney(m.dues)} is due — collect it from their profile.`, 5);
      else if (m.daysLeft != null && m.daysLeft <= 7) message.info(`Plan ends in ${m.daysLeft} day${m.daysLeft === 1 ? '' : 's'} — remind them to renew.`, 5);
      after();
      return true;
    } catch (e) {
      message.error((e as Error).message || 'Could not check in');
      after();
      return false;
    }
  };

  const undo = (memberId: string, name: string) =>
    new Promise<boolean>((resolve) =>
      modal.confirm({
        title: `Undo ${name.split(' ')[0]}’s check-in?`,
        content: 'Use this if they were checked in by mistake.',
        okText: 'Undo check-in',
        okButtonProps: { danger: true },
        centered: true,
        onCancel: () => resolve(false),
        onOk: async () => {
          try {
            await membersApi.act(memberId, { action: 'remove_checkin' });
            message.success('Check-in removed');
            after();
            resolve(true);
          } catch (e) {
            message.error((e as Error).message || 'Could not undo');
            resolve(false);
          }
        },
      }),
    );

  const onScan = useCallback(
    async (token: string) => {
      try {
        const r = await attendanceApi.checkInMember({ method: 'qr', phoneOrId: token });
        message.success(`${r.data?.memberName ?? 'Member'} is checked in`);
        setVersion((v) => v + 1);
        loadBoard();
        return true;
      } catch (e) {
        message.error((e as Error).message || 'That code didn’t work');
        return false;
      }
    },
    [message, loadBoard],
  );

  return (
    <>
      <GymAdminTopbar title="Check-in" subtitle="Find a member and let them in — or let them scan the entrance QR." />

      <motion.main variants={dashStagger} initial="hidden" animate="show" className="w-full px-4 sm:px-6 lg:px-8 pt-1 pb-24 md:pb-12 space-y-4">
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-4 items-start">
          <div className="space-y-4 min-w-0">
            <motion.section variants={dashItem} className="relative z-10 g-card p-5 sm:p-6">
              <DeskSummary board={board} />
              <div className="mt-4" />
              <CheckInSearch onCheckIn={onCheckIn} onUndo={(m) => undo(m.id, m.name)} onScan={onScan} version={version} />
            </motion.section>

            <motion.section variants={dashItem} className="g-card p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <PanelTabs<'today' | 'missing'>
                  id="checkin-tabs"
                  value={tab}
                  onChange={setTab}
                  tabs={[
                    { value: 'today', label: `Today${board ? ` (${board.stats.total})` : ''}` },
                    { value: 'missing', label: 'Not coming' },
                  ]}
                />

              </div>
              {tab === 'today' ? (
                <TodayList board={board} onUndo={(c: TodayCheckIn) => undo(c.memberId, c.name)} />
              ) : (
                <MissingList items={missing} gymName={gymName || 'our gym'} days={days} onDays={(d) => { setMissing(null); setDays(d); }} />
              )}
            </motion.section>
          </div>

          <motion.aside variants={dashItem} className="xl:sticky xl:top-4">
            <EntranceQrCard enabled={qrEnabled} gymName={gymName || 'Your gym'} latest={board?.items[0] ?? null} />
          </motion.aside>
        </div>
      </motion.main>

    </>
  );
}
