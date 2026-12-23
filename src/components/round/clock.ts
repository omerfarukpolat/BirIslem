import { batch, signal } from '@preact/signals';
import { sfx } from '../../state/sound';

export type Phase = 'countdown' | 'playing' | 'celebrate' | 'done';

/** Kelime ve işlem turları aynı geri sayımı ve süre sınırını kullanır. */
export function createClock(timeLimit: number, startAt = performance.now(), onTimeout: () => void) {
  const limitMs = timeLimit * 1000;
  const now = () => performance.now();
  const elapsed = () => Math.min(limitMs, Math.max(0, now() - startAt));

  const phase = signal<Phase>(now() < startAt ? 'countdown' : 'playing');
  const secondsLeft = signal(Math.ceil((limitMs - elapsed()) / 1000));
  const countdown = signal(Math.max(0, Math.ceil((startAt - now()) / 1000)));
  /** Oyun başladığında (performance.now) — süre çubuğunu senkronlamak için */
  const playingSince = signal<number | null>(phase.value === 'playing' ? now() : null);

  const tick = () => {
    if (phase.value === 'done') return;
    const t = now();
    if (phase.value === 'countdown') {
      const left = Math.ceil((startAt - t) / 1000);
      if (left > 0) {
        if (left !== countdown.value) {
          countdown.value = left;
          sfx.count();
        }
        return;
      }
      batch(() => {
        countdown.value = 0;
        phase.value = 'playing';
        playingSince.value = t;
      });
      sfx.go();
    }
    if (phase.value !== 'playing') return;
    const left = Math.max(0, Math.ceil((limitMs - (t - startAt)) / 1000));
    if (left !== secondsLeft.value) {
      secondsLeft.value = left;
      if (left > 0 && left <= 10) sfx.tick();
    }
    if (t - startAt >= limitMs) onTimeout();
  };

  const interval = setInterval(tick, 200);
  const onVisible = () => document.visibilityState === 'visible' && tick();
  document.addEventListener('visibilitychange', onVisible);

  function stop() {
    clearInterval(interval);
    document.removeEventListener('visibilitychange', onVisible);
  }

  return { limitMs, startAt, elapsed, phase, secondsLeft, countdown, playingSince, tick, stop };
}

export type RoundClock = ReturnType<typeof createClock>;
