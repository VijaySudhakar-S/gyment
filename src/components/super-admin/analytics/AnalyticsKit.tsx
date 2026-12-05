/**
 * Barrel for the super-admin analytics UI (Dashboard, Revenue, Reports).
 *   PeriodFilter  – period pills + custom month range
 *   Indicators    – Badge, InfoTip, CompareText, Meter
 *   Panels        – NowPanel, SectionHead, ShareBars, PanelTabs, Empty
 *   StatusBar     – StatusBar, GymStatusBar
 */
export { PeriodFilter } from './PeriodFilter';
export { Badge, InfoTip, CompareText, Meter } from './Indicators';
export { NowPanel, SectionHead, ShareBars, PanelTabs, Empty } from './Panels';
export { StatusBar, GymStatusBar } from './StatusBar';
export type { NowItem, BadgeTone } from '@/types/superAdminUi';
