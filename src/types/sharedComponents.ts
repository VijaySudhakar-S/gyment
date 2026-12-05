import { HTMLMotionProps } from 'framer-motion';
import React from 'react';


export type BadgeVariant = 'ok' | 'warn' | 'bad' | 'neu' | 'info';

export interface StatusBadgeProps {
  status?: string;
  variant?: BadgeVariant;
  children?: React.ReactNode;
  className?: string;
}


export interface MotionContainerProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}
