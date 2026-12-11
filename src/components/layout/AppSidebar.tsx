'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronsUpDown, Lock, PanelLeftClose, PanelLeftOpen, X, type LucideIcon } from 'lucide-react';

export interface AppNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Count pill (e.g. unread notifications). Hidden when 0/undefined. */
  badge?: number;
  /** Shown with a lock: the page opens but explains it's restricted. */
  locked?: boolean;
}

export interface AppNavSection {
  title?: string;
  items: AppNavItem[];
}

interface AppSidebarProps {
  /** Unique per portal so the sliding active state doesn't jump between layouts */
  portalId: string;
  sections: AppNavSection[];
  isActive: (href: string) => boolean;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
  /** Small line under the wordmark, e.g. "Super Admin" or the gym name */
  caption: string;
  user: { name: string; caption: string; initials: string };
  renderProfileMenu: (open: boolean, close: () => void, className: string) => React.ReactNode;
}

const EASE = [0.22, 1, 0.36, 1] as const;

/*
 * Vertical rhythm is tuned so 9–10 items + headings fit without scrolling on
 * 720px-tall screens; it tightens further on very short viewports.
 */
const ITEM_H = 'h-10 [@media(max-height:760px)]:h-9';

function SidebarBody({
  portalId,
  sections,
  isActive,
  collapsed,
  onNavigate,
  onToggleCollapsed,
  caption,
  user,
  renderProfileMenu,
  onCloseMobile,
}: Omit<AppSidebarProps, 'mobileOpen' | 'onMobileOpenChange'> & {
  onNavigate: () => void;
  onCloseMobile?: () => void;
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const iconButton =
    'w-8 h-8 rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer';

  return (
    <div className="app-sidebar-surface relative isolate h-full flex flex-col rounded-[22px] text-white border border-white/6">
      {/* Slow drifting light — clipped here so menus and tooltips can still overflow */}
      <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden rounded-[22px] pointer-events-none">
        <div className="sb-blob sb-blob-1 w-[110%] aspect-square -top-[15%] -left-[45%] bg-[#6ee7a0]/45" />
        <div className="sb-blob sb-blob-2 w-[95%] aspect-square top-[30%] -right-[50%] bg-[#bef264]/30" />
        <div className="sb-blob sb-blob-3 w-[120%] aspect-square -bottom-[25%] -left-[30%] bg-[#04391f]/70" />
        <div className="sb-blob sb-blob-4 w-[70%] aspect-square top-[55%] left-[10%] bg-[#34d399]/35" />
      </div>
      {/* Brand */}
      <div
        className={`flex items-center shrink-0 h-18 [@media(max-height:720px)]:h-15.5 ${
          collapsed ? 'justify-center' : 'justify-between pl-5 pr-3'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 shrink-0 rounded-[10px] bg-[#ffffff] flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/gymentLogo-mark.avif" alt="GYMENT" className="w-[22px] h-auto" draggable={false} />
          </span>
          {!collapsed && (
            <span className="min-w-0 leading-tight">
              <span className="block text-[15px] font-bold tracking-[0.08em]">GYMENT</span>
              <span className="block text-[11px] text-white/60 truncate" suppressHydrationWarning>
                {caption}
              </span>
            </span>
          )}
        </div>
        {!collapsed &&
          (onCloseMobile ? (
            <button type="button" onClick={onCloseMobile} aria-label="Close menu" className={iconButton}>
              <X className="w-4.25 h-4.25" />
            </button>
          ) : (
            <button type="button" onClick={onToggleCollapsed} aria-label="Collapse sidebar" className={iconButton}>
              <PanelLeftClose className="w-4.25 h-4.25" />
            </button>
          ))}
      </div>

      <div className={`h-px shrink-0 bg-white/10 ${collapsed ? 'mx-4' : 'mx-5'}`} />

      {/* Navigation */}
      <nav
        className={`app-scroll relative z-10 min-h-0 py-3 [@media(max-height:720px)]:py-2 ${collapsed ? 'flex-1' : 'shrink'} ${
          collapsed ? 'px-3 overflow-visible' : 'px-3 overflow-y-auto overflow-x-hidden'
        }`}
      >
        {sections.map((section, si) => (
          <div key={si} className={si > 0 ? 'mt-4 [@media(max-height:760px)]:mt-2.5' : ''}>
            {section.title &&
              (collapsed ? (
                <div className="mx-auto mb-2 h-px w-5 bg-white/10" />
              ) : (
                <div className="px-3 mb-1 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white/60">
                  {section.title}
                </div>
              ))}
            <ul className="space-y-1.5 [@media(max-height:760px)]:space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <li key={item.href} className="relative group/nav">
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      className={`relative flex items-center ${ITEM_H} rounded-xl text-[13.5px] tracking-[0.005em] transition-colors duration-200 ${
                        collapsed ? 'justify-center' : 'gap-3 px-3'
                      } ${active ? 'text-white font-semibold' : 'text-white/85 hover:text-white font-medium'}`}
                    >
                      {active && (
                        <motion.span
                          layoutId={`${portalId}-nav-active`}
                          transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                          className="absolute inset-0 rounded-xl bg-white/18 border border-white/16 backdrop-blur-sm"
                        />
                      )}
                      {!active && (
                        <span className="absolute inset-0 rounded-xl bg-white/10 opacity-0 transition-opacity duration-200 group-hover/nav:opacity-100" />
                      )}
                      <Icon
                        className={`relative w-4.5 h-4.5 shrink-0 ${
                          active ? 'text-white stroke-[2.1]' : 'stroke-[1.8]'
                        }`}
                      />
                      {!collapsed && <span className={`relative truncate ${item.locked ? 'opacity-70' : ''}`}>{item.label}</span>}
                      {!collapsed && item.locked && <Lock aria-label="Restricted" className="relative ml-auto w-3.5 h-3.5 opacity-70" />}
                      {!collapsed && !!item.badge && (
                        <span
                          aria-label={`${item.badge} unread`}
                          className="relative ml-auto min-w-5.5 h-5 px-1.5 rounded-full bg-white text-[#14633d] text-[11px] font-bold leading-5 text-center tabular-nums shadow-[0_1px_2px_rgba(0,0,0,0.15)]"
                        >
                          {item.badge > 99 ? '99+' : item.badge}
                        </span>
                      )}

                      {collapsed && !!item.badge && (
                        <span className="absolute top-1 right-1.5 min-w-4 h-4 px-1 rounded-full bg-[#ef4444] text-white text-[9.5px] font-bold leading-4 text-center ring-2 ring-[#1c7a4a]">
                          {item.badge > 9 ? '9+' : item.badge}
                        </span>
                      )}
                    </Link>

                    {collapsed && (
                      <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 z-50 whitespace-nowrap rounded-lg bg-[#0e4a2c] border border-white/15 px-2.5 py-1.5 text-xs font-medium text-white opacity-0 -translate-x-1 transition-all duration-150 group-hover/nav:opacity-100 group-hover/nav:translate-x-0">
                        {item.label}
                        {!!item.badge && ` · ${item.badge} unread`}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Brand illustration — fills only the free space under the menu, never overlaps it */}
      {!collapsed && (
        <div aria-hidden className="sidebar-art relative flex-1 min-h-0 pointer-events-none px-3">
          <div className="absolute -inset-x-2 bottom-0 -top-6 flex items-end justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/loginLeft3d.avif"
              alt=""
              draggable={false}
              className="w-full h-full object-contain object-bottom select-none "
            />
          </div>
        </div>
      )}

      {/* Footer */}
      {/* <div className="relative z-10 shrink-0">
        {collapsed && (
          <div className="flex justify-center pb-1">
            <button type="button" onClick={onToggleCollapsed} aria-label="Expand sidebar" className={iconButton}>
              <PanelLeftOpen className="w-4.25 h-4.25" />
            </button>
          </div>
        )}
        <div className={`h-px bg-white/10 ${collapsed ? 'mx-4' : 'mx-5'}`} />
        <div ref={profileRef} className="relative p-2.5">
          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            className={`w-full flex items-center gap-3 rounded-xl p-2 transition-colors cursor-pointer hover:bg-white/8 ${
              collapsed ? 'justify-center' : ''
            }`}
            aria-label="Open profile menu"
          >
            <span
              className="w-9 h-9 shrink-0 rounded-full bg-white/12 text-white border border-white/20 flex items-center justify-center text-[12px] font-semibold tracking-wide"
              suppressHydrationWarning
            >
              {user.initials || <span className="w-3.5 h-3.5 rounded-full bg-white/25 animate-pulse" />}
            </span>
            {!collapsed && (
              <>
                <span className="min-w-0 flex-1 text-left leading-tight">
                  <span className="block text-[13px] font-semibold truncate" suppressHydrationWarning>
                    {user.name || <span className="block h-3 w-20 my-0.5 rounded bg-white/25 animate-pulse" />}
                  </span>
                  <span className="block text-[11px] text-white/55 truncate mt-0.5" suppressHydrationWarning>
                    {user.caption || <span className="block h-2.5 w-14 rounded bg-white/15 animate-pulse" />}
                  </span>
                </span>
                <ChevronsUpDown className="w-4 h-4 text-white/30 shrink-0" />
              </>
            )}
          </button>
          {renderProfileMenu(
            profileOpen,
            () => setProfileOpen(false),
            `absolute bottom-full mb-1 ${collapsed ? 'left-2.5' : 'left-2.5 right-2.5'} w-60 origin-bottom-left`
          )}
        </div>
      </div> */}
      
    </div>
  );
}

export function AppSidebar(props: AppSidebarProps) {
  const { collapsed, mobileOpen, onMobileOpenChange } = props;

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onMobileOpenChange(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen, onMobileOpenChange]);

  return (
    <>
      {/* Desktop */}
      <aside
        className={`hidden md:block sticky top-0 h-dvh shrink-0 p-3 pr-0 z-40 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          collapsed ? 'w-21' : 'w-65'
        }`}
      >
        <SidebarBody {...props} onNavigate={() => undefined} />
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="md:hidden fixed inset-0 z-60">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => onMobileOpenChange(false)}
              className="absolute inset-0 bg-[#05140c]/45 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ x: '-105%' }}
              animate={{ x: 0 }}
              exit={{ x: '-105%' }}
              transition={{ duration: 0.36, ease: EASE }}
              className="absolute inset-y-0 left-0 w-[min(288px,84vw)] p-2.5"
            >
              <SidebarBody
                {...props}
                portalId={`${props.portalId}-mobile`}
                collapsed={false}
                onNavigate={() => onMobileOpenChange(false)}
                onCloseMobile={() => onMobileOpenChange(false)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
