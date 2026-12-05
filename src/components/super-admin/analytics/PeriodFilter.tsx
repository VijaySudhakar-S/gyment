'use client';

import { DatePicker } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { motion } from 'framer-motion';
import type { RangeKey, RangeParams } from '@/types/analytics';

export const OPTIONS: { value: RangeKey; label: string }[] = [
  { value: 'THIS_MONTH', label: 'This month' },
  { value: 'LAST_MONTH', label: 'Last month' },
  { value: 'LAST_3', label: 'Last 3 months' },
  { value: 'LIFETIME', label: 'Lifetime' },
  { value: 'CUSTOM', label: 'Custom' },
];

/** Period pills + month-range picker for Custom. */
export function PeriodFilter({ value, onChange, id }: { value: RangeParams; onChange: (v: RangeParams) => void; id: string }) {
  const thisMonth = dayjs().startOf('month');
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
      <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto [scrollbar-width:none]">
        <div className="g-glass inline-flex p-1 rounded-full border">
          {OPTIONS.map((o) => {
            const active = value.range === o.value;
            return (
              <motion.button
                key={o.value}
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() =>
                  onChange(
                    o.value === 'CUSTOM'
                      ? { range: 'CUSTOM', from: value.from ?? thisMonth.subtract(2, 'month').format('YYYY-MM'), to: value.to ?? thisMonth.format('YYYY-MM') }
                      : { range: o.value },
                  )
                }
                className={`relative h-8 px-3.5 rounded-full text-[12.5px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${active ? 'text-white' : 'text-gyment-muted hover:text-gyment-text'}`}
              >
                {active && <motion.span layoutId={`${id}-period`} transition={{ type: 'spring', stiffness: 450, damping: 38 }} className="absolute inset-0 rounded-full bg-primary" />}
                <span className="relative">{o.label}</span>
              </motion.button>
            );
          })}
        </div>
      </div>
      {value.range === 'CUSTOM' && (
        <DatePicker.RangePicker
          picker="month"
          allowClear={false}
          inputReadOnly
          format="MMM YYYY"
          value={[dayjs(`${value.from}-01`), dayjs(`${value.to}-01`)]}
          disabledDate={(d: Dayjs) => d.isAfter(thisMonth, 'month')}
          onChange={(v) => {
            if (v && v[0] && v[1]) onChange({ range: 'CUSTOM', from: v[0].format('YYYY-MM'), to: v[1].format('YYYY-MM') });
          }}
          className="gyment-date-field !w-[230px]"
          classNames={{ popup: { root: 'gyment-date-popup' } }}
        />
      )}
    </div>
  );
}
