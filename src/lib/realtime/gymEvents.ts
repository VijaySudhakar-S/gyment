
import { EventEmitter } from 'events';
import type { GymLiveEvent } from '@/types/realtime';

const g = globalThis as unknown as { __gymBus?: EventEmitter };
const bus = g.__gymBus ?? (g.__gymBus = new EventEmitter());
bus.setMaxListeners(0);

export function publishGymEvent(gymId: string, event: GymLiveEvent) {
  bus.emit(`gym:${gymId}`, event);
}

export function subscribeGymEvents(gymId: string, fn: (e: GymLiveEvent) => void) {
  const ch = `gym:${gymId}`;
  bus.on(ch, fn);
  return () => { bus.off(ch, fn); };
}
