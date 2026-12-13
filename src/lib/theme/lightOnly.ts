/** Public pages always show in light mode, whatever theme the person picked inside the app. */
const EXACT = ['/', '/partner', '/login', '/signup', '/forgot-password', '/reset-password', '/dealer/login', '/member/login', '/super-admin/login'];
const PREFIX = ['/partner/', '/m/'];
export const isLightOnly = (path: string | null | undefined) => !!path && (EXACT.includes(path) || PREFIX.some((p) => path.startsWith(p)));
