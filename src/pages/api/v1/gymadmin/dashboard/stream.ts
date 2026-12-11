/**
 * GET /api/v1/gymadmin/dashboard/stream — Server-Sent Events for the owner dashboard.
 * Sends `checkin` when anyone checks in (front desk, trainer, member QR). Heartbeat every 25s.
 */
import type { NextApiResponse } from 'next';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { subscribeGymEvents } from '@/lib/realtime/gymEvents';

export const config = { api: { responseLimit: false } };

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  if (req.user!.role === 'TRAINER') return res.status(403).json({ status: false, code: 'NOT_ALLOWED', message: 'Trainers use the trainer app.' });

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
    // Next.js gzips API responses by default, which holds SSE frames in a buffer until the stream ends
    'Content-Encoding': 'none',
  });
  res.flushHeaders?.();
  res.write('retry: 5000\n: connected\n\n');

  const send = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  const off = subscribeGymEvents(req.user!.gymId, (e) => send(e.type, e));
  const beat = setInterval(() => res.write(': ping\n\n'), 25_000);

  await new Promise<void>((resolve) => {
    const done = () => { clearInterval(beat); off(); resolve(); };
    req.on('close', done);
    res.on('error', done);
  });
}

export default withGymAuth(handler);
