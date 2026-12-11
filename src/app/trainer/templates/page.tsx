'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTrainer } from '@/context/TrainerContext';
import { trainerTemplatesApi } from '@/lib/api/trainer/trainer.api';
import { TemplatesBoard } from '@/components/trainer/TemplatesBoard';

/** Trainer app → Templates. */
export default function TrainerTemplatesPage() {
  const router = useRouter();
  const { me } = useTrainer();
  useEffect(() => {
    if (me && !me.features.workouts) router.replace('/trainer');
  }, [me, router]);
  return <TemplatesBoard api={trainerTemplatesApi} />;
}
