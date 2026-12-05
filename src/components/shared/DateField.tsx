'use client';

import React from 'react';
import { DatePicker } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { CalendarDays } from 'lucide-react';

interface DateFieldProps {
  id?: string;
  /** 'YYYY-MM-DD' or '' */
  value: string;
  onChange: (value: string) => void;
  /** Earliest / latest selectable day, 'YYYY-MM-DD' */
  min?: string;
  max?: string;
  error?: boolean;
  placeholder?: string;
  disabled?: boolean;
  /** Small one-tap shortcuts under the calendar, e.g. Today / End of current period */
  presets?: { label: string; value: string }[];
}

/**
 * Calendar date field matching the modal inputs (rounded, green focus, glass background).
 * Works in 'YYYY-MM-DD' strings so callers never deal with Date/time-zone objects.
 */
export function DateField({ id, value, onChange, min, max, error, placeholder = 'Pick a date', disabled, presets }: DateFieldProps) {
  const minD = min ? dayjs(min) : null;
  const maxD = max ? dayjs(max) : null;
  return (
    <DatePicker
      id={id}
      value={value ? dayjs(value) : null}
      onChange={(d: Dayjs | null) => onChange(d ? d.format('YYYY-MM-DD') : '')}
      format="D MMM YYYY"
      allowClear={false}
      inputReadOnly
      disabled={disabled}
      placeholder={placeholder}
      suffixIcon={<CalendarDays className="w-4 h-4" />}
      disabledDate={(d) => (!!minD && d.isBefore(minD, 'day')) || (!!maxD && d.isAfter(maxD, 'day'))}
      showNow={false}
      presets={presets?.map((p) => ({ label: p.label, value: dayjs(p.value) }))}
      classNames={{ popup: { root: 'gyment-date-popup' } }}
      className={`gyment-date-field w-full ${error ? 'gyment-date-field-error' : ''}`}
    />
  );
}
