'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { App, QRCode } from 'antd';
import { Download, Lock, Maximize2, X } from 'lucide-react';
import { checkinApi } from '@/lib/api/gymadmin/checkin.api';
import type { TodayCheckIn } from '@/types/checkin';

/**
 * The gym's entrance QR. Members open the GYMENT app and scan it to check themselves in.
 * "Show on screen" turns this device into a kiosk that greets each person who scans.
 */
export function EntranceQrCard({ enabled, gymName, latest }: { enabled: boolean; gymName: string; latest: TodayCheckIn | null }) {
  const { message } = App.useApp();
  const [token, setToken] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [kiosk, setKiosk] = useState(false);
  const [now, setNow] = useState(0);
  const [openedAt, setOpenedAt] = useState(0);

  // clock for the kiosk greeting (shows for a minute after each check-in)
  useEffect(() => {
    if (!kiosk) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    const t0 = setTimeout(() => setOpenedAt(Date.now()), 0);
    return () => {
      clearInterval(t);
      clearTimeout(t0);
    };
  }, [kiosk]);

  useEffect(() => {
    if (!enabled) return;
    checkinApi
      .entranceQr()
      .then((r) => setToken(r.data?.token ?? null))
      .catch((e) => setErr((e as Error).message || 'Could not load the QR'));
  }, [enabled]);

  useEffect(() => {
    if (!kiosk) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && setKiosk(false);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [kiosk]);

  /** Greet only someone who scanned the QR after this screen was opened, for 30 seconds. */
  const greet = (c: TodayCheckIn) => {
    const at = new Date(c.at).getTime();
    return c.method === 'QR_CODE' && openedAt > 0 && at >= openedAt - 5000 && now - at < 30_000;
  };

  /** Draws an A4 poster (300 dpi) with the gym name and QR, and downloads it as a PNG. */
  const downloadPoster = () => {
    const qr = document.querySelector<HTMLCanvasElement>('#entrance-qr canvas');
    if (!qr) return;
    const W = 2480, H = 3508;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const font = (w: string, px: number) => `${w} ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    // background: soft mint-to-white page, green gradient band with a curved edge
    const page = ctx.createLinearGradient(0, 0, 0, H);
    page.addColorStop(0, '#f1faf4');
    page.addColorStop(1, '#ffffff');
    ctx.fillStyle = page;
    ctx.fillRect(0, 0, W, H);
    const band = ctx.createLinearGradient(0, 0, W, 1600);
    band.addColorStop(0, '#0f4d2c');
    band.addColorStop(0.55, '#1a7a45');
    band.addColorStop(1, '#2fae68');
    ctx.fillStyle = band;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, 1380);
    ctx.quadraticCurveTo(W / 2, 1680, 0, 1380);
    ctx.closePath();
    ctx.fill();
    // soft glow behind the title
    const glow = ctx.createRadialGradient(W * 0.78, 220, 0, W * 0.78, 220, 900);
    glow.addColorStop(0, 'rgba(123,224,165,0.35)');
    glow.addColorStop(1, 'rgba(123,224,165,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, 1500);

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = font('500', 72);
    ctx.fillText('Welcome to', W / 2, 330);
    ctx.fillStyle = '#ffffff';
    ctx.font = font('700', 180);
    ctx.fillText(gymName, W / 2, 540, W - 300);
    ctx.fillStyle = '#7be0a5';
    ctx.font = font('700', 120);
    ctx.fillText('Scan to check in', W / 2, 760);

    // white QR card overlapping the band
    const size = 1400, x = (W - size) / 2, y = 1000, pad = 110;
    ctx.save();
    ctx.shadowColor = 'rgba(10,40,25,0.25)';
    ctx.shadowBlur = 80;
    ctx.shadowOffsetY = 30;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(x - pad, y - pad, size + pad * 2, size + pad * 2, 90);
    ctx.fill();
    ctx.restore();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qr, x, y, size, size);

    // three steps
    const steps = ['Open the GYMENT app', 'Tap Check in', 'Scan this code'];
    const top = 2840, colW = (W - 300) / 3;
    steps.forEach((t, i) => {
      const cx = 150 + colW * i + colW / 2;
      const dot = ctx.createLinearGradient(cx - 90, top - 90, cx + 90, top + 90);
      dot.addColorStop(0, '#1a7a45');
      dot.addColorStop(1, '#2fae68');
      ctx.fillStyle = dot;
      ctx.beginPath();
      ctx.arc(cx, top, 90, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = font('700', 100);
      ctx.fillText(String(i + 1), cx, top + 36);
      ctx.fillStyle = '#14301f';
      ctx.font = font('600', 64);
      ctx.fillText(t, cx, top + 200, colW - 40);
    });

    ctx.fillStyle = '#7a8a81';
    ctx.font = font('500', 48);
    ctx.fillText('Your visit is recorded automatically · Powered by GYMENT', W / 2, H - 120);

    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `${gymName.replace(/[^\w-]+/g, '-')}-checkin-poster-A4.png`;
    a.click();
    message.success('A4 poster downloaded. Print it and stick it at the entrance.', 4);
  };

  const url = token && typeof window !== 'undefined' ? `${window.location.origin}/member?qr=${encodeURIComponent(token)}` : '';

  if (!enabled) {
    return (
      <div className="g-card p-5 text-center">
        <span className="mx-auto w-12 h-12 rounded-2xl bg-gyment-text/[0.05] text-gyment-muted flex items-center justify-center"><Lock className="w-5 h-5" /></span>
        <h3 className="m-0 mt-3 text-[15px] font-semibold text-gyment-text">QR self check-in</h3>
        <p className="m-0 mt-1 text-[13px] text-gyment-muted">Available on Growth and Pro plans.</p>
        <Link href="/gym-admin/settings" className="mt-3 inline-flex h-9 px-4 items-center rounded-xl border border-gyment-text/10 text-[13px] font-semibold text-gyment-text hover:bg-gyment-text/[0.03]">See plans</Link>
      </div>
    );
  }

  return (
    <>
      <div className="g-card p-5 overflow-hidden relative">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="m-0 text-[16px] font-semibold text-gyment-text">Self check-in QR</h3>
          </div>
          <span className="shrink-0 h-6 px-2 rounded-full bg-[#2fae68]/12 text-[#1f8954] dark:text-[#6fe0a0] text-[11.5px] font-semibold inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#2fae68] animate-pulse" /> Live
          </span>
        </div>

        <button
          type="button"
          disabled={!url}
          onClick={() => setKiosk(true)}
          aria-label="Show the QR full screen"
          id="entrance-qr"
          className="group relative mt-4 mx-auto block w-fit rounded-2xl border border-gyment-text/[0.08] p-3 cursor-zoom-in shadow-[0_10px_30px_-18px_rgba(31,137,84,0.5)] hover:shadow-[0_16px_36px_-16px_rgba(31,137,84,0.55)] transition-shadow"
          style={{ background: '#fff' }}
        >
          {url ? <QRCode value={url} size={176} type="canvas" color="#14301f" bgColor="#ffffff" bordered={false} errorLevel="M" /> : <div className="w-[176px] h-[176px] flex items-center justify-center text-[12.5px] text-gyment-muted text-center px-4">{err || 'Loading…'}</div>}
          <span className="absolute inset-0 rounded-2xl bg-black/0 group-hover:bg-black/[0.03] transition-colors" />
        </button>

        {latest?.method === 'QR_CODE' && (
          <p className="m-0 mt-3 text-center text-[12.5px] text-gyment-muted">
            Last scan: <b className="font-semibold text-gyment-text">{latest.name.split(' ')[0]}</b> · {new Date(latest.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })}
          </p>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" disabled={!url} onClick={() => setKiosk(true)} className="h-11 rounded-xl bg-[#1f8954] hover:bg-[#1a7547] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 active:scale-[0.98] transition-transform">
            <Maximize2 className="w-4 h-4" /> Show on screen
          </button>
          <button type="button" disabled={!url} onClick={downloadPoster} className="h-11 rounded-xl border border-gyment-text/10 text-[13px] font-semibold text-gyment-text inline-flex items-center justify-center gap-2 cursor-pointer hover:bg-gyment-text/[0.03] active:scale-[0.98] transition-transform">
            <Download className="w-4 h-4" /> Print poster
          </button>
        </div>
        <p className="m-0 mt-2 text-[11.5px] text-gyment-muted text-center">“Show on screen” turns a tablet at the door into a check-in stand.</p>
      </div>

      {kiosk && url && createPortal(
        <div role="dialog" aria-label="Check-in screen" className="fixed inset-0 z-[3000] bg-[#0f2a1b] text-white flex flex-col items-center justify-center p-6">
          <button type="button" onClick={() => setKiosk(false)} aria-label="Close" className="absolute top-5 right-5 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer">
            <X className="w-5 h-5" />
          </button>
          <div className="text-[15px] text-white/70">{gymName}</div>
          <h2 className="m-0 mt-1 text-[34px] sm:text-[44px] font-semibold tracking-[-0.02em] text-center">Scan to check in</h2>
          <div className="mt-6 rounded-3xl bg-white p-5" style={{ background: '#fff' }}>
            <QRCode value={url} size={Math.min(360, typeof window !== 'undefined' ? window.innerWidth - 120 : 360)} color="#14301f" bgColor="#ffffff" bordered={false} errorLevel="M" />
          </div>
          <p className="m-0 mt-5 text-[15px] text-white/70 text-center">Open the GYMENT app and scan</p>
          <div className="h-16 mt-6">
            {latest && greet(latest) && (
              <div key={latest.id} className="rounded-2xl bg-[#2fae68] px-6 py-3 text-[18px] font-semibold animate-[fadeIn_.4s_ease]">
                Welcome, {latest.name.split(' ')[0]}! ✓
              </div>
            )}
          </div>
          <p className="m-0 absolute bottom-5 text-[12px] text-white/40">Press Esc to close</p>
        </div>,
        document.body,
      )}
    </>
  );
}
