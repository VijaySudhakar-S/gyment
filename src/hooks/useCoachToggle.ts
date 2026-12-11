'use client';

import { App } from 'antd';
import { staffApi } from '@/lib/api/gymadmin/staff.api';
import { useGymAdmin } from '@/context/GymAdminContext';
import type { StaffMember } from '@/types/team';

/** Team: turn "admin also works as a trainer" on/off, with a warning before members get unassigned. */
export function useCoachToggle(onDone: () => void) {
  const { message, modal } = App.useApp();
  const { hasFeature, planLoaded } = useGymAdmin();
  const enabled = !planLoaded || hasFeature('trainers');
  const run = async (m: StaffMember, on: boolean) => {
    try {
      const r = await staffApi.setCoach(m.id, on);
      message.success(r.message || 'Done');
      onDone();
    } catch (e) {
      message.error((e as Error).message || 'Could not change this.');
    }
  };
  const toggle = (m: StaffMember) => {
    if (!m.coach) return void run(m, true);
    modal.confirm({
      title: `Stop ${m.name} working as a trainer?`,
      content: 'Members assigned to them become unassigned. Their admin login doesn’t change.',
      okText: 'Stop',
      okButtonProps: { danger: true },
      onOk: () => run(m, false),
    });
  };
  return enabled ? toggle : undefined;
}
